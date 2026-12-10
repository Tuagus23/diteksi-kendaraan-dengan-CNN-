"""Produce and evaluate a candidate classifier from approved Lajur contributions."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from urllib.request import urlopen

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from experiment import metrics
from research.classification import ClassificationDataModule, ClassificationTrainer, TrainingConfig
from vehicle_data import CLASSES, FIELDS
from vehicle_model import load_rgb

BASE_MANIFEST_SHA256 = "79088540c08ccf10f05e9dbf3e0367bc7da8fb22791742c51b6d24338cf66d35"
BASELINE_URL = "https://lajur-deteksi-kendaraan.vercel.app/models/classifier-cnn.onnx"
EXPORTER = ROOT / "web/scripts/export-approved-photos.mjs"
LOCKED_DATA = ROOT / "artifacts/colab-full-run"


class BrowserTrainingData(ClassificationDataModule):
    def loader(self, split, architecture, batch_size=32, *, seed=None):
        # Browser inference resizes the whole photo to 224 × 224 for both architectures.
        return super().loader(split, "cnn", batch_size, seed=seed)


def write_json(destination, data):
    with tempfile.NamedTemporaryFile(
        mode="w", encoding="utf-8", dir=destination.parent, delete=False
    ) as file:
        json.dump(data, file, ensure_ascii=False, indent=2)
        file.write("\n")
    temporary = Path(file.name)
    try:
        temporary.replace(destination)
    finally:
        temporary.unlink(missing_ok=True)


def approved_snapshot():
    return json.loads(subprocess.check_output(
        ["node", str(EXPORTER), "snapshot"], encoding="utf-8"
    ))


def load_locked_data(root, manifest, scratch):
    content = manifest.read_bytes()
    if hashlib.sha256(content).hexdigest() != BASE_MANIFEST_SHA256:
        raise ValueError("Manifest berbeda dari split Colab 3.200/400/399 yang dikunci.")
    staged = scratch / "base-manifest.csv"
    with staged.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(json.loads(content)["rows"])
    return BrowserTrainingData(root, staged)


def image_hash(path):
    image = load_rgb(path).convert("L").resize((9, 8), Image.Resampling.LANCZOS)
    values = np.asarray(image)
    return int.from_bytes(np.packbits(values[:, 1:] > values[:, :-1]).tobytes(), "big")


def add_contributions(data, rows, downloads):
    """Keep split assignments and screen recompressed duplicates across all splits."""
    accepted = dict.fromkeys(CLASSES, 0)
    duplicates = 0
    known_sha = {row["sha256"] for row in data.rows}
    hashes = [image_hash(data.root / row["path"]) for row in data.rows]
    labels_by_sha = {}
    for row in rows:
        labels_by_sha.setdefault(row["sha256"], set()).add(row["label"])
    for row in rows:
        path = downloads / (row["id"] + ".jpg")
        if row["sha256"] in known_sha or len(labels_by_sha[row["sha256"]]) > 1:
            duplicates += 1
            continue
        fingerprint = image_hash(path)
        if any((fingerprint ^ known).bit_count() <= 4 for known in hashes):
            duplicates += 1
            continue
        hashes.append(fingerprint)
        known_sha.add(row["sha256"])
        accepted[row["label"]] += 1
        data.rows.append({
            "path": str(path.resolve()),
            "label": row["label"],
            "sha256": row["sha256"],
            "group": row["id"],
            "split": "train",
        })
    return accepted, duplicates


def download_baseline(path):
    with urlopen(BASELINE_URL, timeout=30) as response:
        content = response.read(16_000_001)
    if not content or len(content) > 16_000_000:
        raise ValueError("Ukuran ONNX produksi tidak valid.")
    path.write_bytes(content)
    return hashlib.sha256(content).hexdigest()


def score_onnx_models(data, models, threads):
    import onnxruntime as ort

    options = ort.SessionOptions()
    options.intra_op_num_threads = threads
    sessions = {
        name: ort.InferenceSession(str(path), sess_options=options, providers=["CPUExecutionProvider"])
        for name, path in models.items()
    }
    counts = {name: np.zeros((len(CLASSES), len(CLASSES)), dtype=int) for name in models}
    for row in data.split("test"):
        image = load_rgb(data.root / row["path"]).resize((224, 224), Image.Resampling.BILINEAR)
        tensor = np.asarray(image, dtype=np.float32).transpose(2, 0, 1)[None] / 255
        label = CLASSES.index(row["label"])
        for name, session in sessions.items():
            scores, = session.run(["scores"], {"image": tensor})
            if scores.shape != (1, len(CLASSES)) or not np.isfinite(scores).all():
                raise ValueError(f"Keluaran ONNX {name} tidak sah.")
            counts[name][label, scores.argmax()] += 1
    return {name: metrics(matrix.tolist()) for name, matrix in counts.items()}


def added_value(baseline, candidate):
    delta = {"macro_f1": candidate["macro_f1"] - baseline["macro_f1"]}
    delta.update({
        label: candidate["per_class"][label]["f1"] - baseline["per_class"][label]["f1"]
        for label in CLASSES
    })
    passes = delta["macro_f1"] > 0 and all(delta[label] >= 0 for label in CLASSES)
    return delta, passes


def fit_candidate(data, directory, epochs, threads):
    import torch
    from export_models import BrowserClassifier, export_model
    from vehicle_model import load_checkpoint

    torch.set_num_threads(threads)
    config = TrainingConfig("mobilenet_v3_small", directory, epochs=epochs)
    checkpoint = ClassificationTrainer(data, config).fit()
    model, _ = load_checkpoint(checkpoint)
    candidate = directory / "classifier-candidate.onnx"
    export_model(BrowserClassifier(model), 224, ["scores"], candidate)
    return candidate


def run(args):
    target = args.output.resolve()
    target.mkdir(parents=True, exist_ok=True)
    state = target / "last-completed.json"
    with tempfile.TemporaryDirectory(prefix="work-", dir=target) as temporary:
        scratch = Path(temporary)
        rows = [] if args.baseline_only else approved_snapshot()
        if not rows and not args.baseline_only:
            print("Tidak ada foto yang disetujui di Neon. Pelatihan dilewati.")
            return

        baseline_model = scratch / "baseline.onnx"
        baseline_hash = download_baseline(baseline_model)
        fingerprint = hashlib.sha256(json.dumps(
            [BASE_MANIFEST_SHA256, baseline_hash, args.epochs, rows], sort_keys=True
        ).encode()).hexdigest()
        if not args.baseline_only and state.exists():
            if json.loads(state.read_text(encoding="utf-8"))["input_sha256"] == fingerprint:
                print("Kumpulan foto disetujui dan model produksi sama dengan percobaan terakhir.")
                return

        data = load_locked_data(args.data, args.manifest, scratch)
        report = {
            "baseline_sha256": baseline_hash,
            "base_manifest_sha256": BASE_MANIFEST_SHA256,
            "test_photos": len(data.split("test")),
            "approved_photos": len(rows),
            "candidate": None,
        }
        if args.baseline_only:
            report.update(score_onnx_models(data, {"baseline": baseline_model}, args.threads))
            write_json(target / "baseline.json", report)
            print(json.dumps(report, ensure_ascii=False, indent=2))
            return

        downloads = scratch / "approved"
        downloads.mkdir()
        subprocess.run(
            ["node", str(EXPORTER), "download", str(downloads)],
            input=json.dumps(rows), encoding="utf-8", check=True,
        )
        accepted, duplicates = add_contributions(data, rows, downloads)
        report.update({"added_to_train": accepted, "excluded_as_duplicates_or_conflicts": duplicates})
        if not sum(accepted.values()):
            report["status"] = "skipped_no_usable_contributions"
            write_json(target / "last-skipped.json", report)
            print(json.dumps(report, ensure_ascii=False, indent=2))
            return

        report["input_sha256"] = fingerprint
        data.fingerprint = fingerprint
        report["epochs_max"] = args.epochs
        with tempfile.TemporaryDirectory(prefix="candidate-", dir=target) as candidate_staging:
            staging = Path(candidate_staging)
            model = fit_candidate(data, staging, args.epochs, args.threads)
            scores = score_onnx_models(
                data, {"baseline": baseline_model, "candidate": model}, args.threads
            )
            if approved_snapshot() != rows:
                raise ValueError("Persetujuan di Neon berubah saat pelatihan. Jalankan lagi.")
            if download_baseline(baseline_model) != baseline_hash:
                raise ValueError("Model web berubah saat evaluasi. Jalankan lagi dengan pembanding baru.")

            delta, passes = added_value(scores["baseline"], scores["candidate"])
            stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
            run_dir = target / stamp
            run_dir.mkdir()
            for artifact in staging.iterdir():
                artifact.replace(run_dir / artifact.name)
            report.update(scores)
            report.update({
                "status": "ready_for_review" if passes else "did_not_pass",
                "delta_f1": delta,
                "candidate_path": str(run_dir / model.name),
                "candidate_sha256": hashlib.sha256((run_dir / model.name).read_bytes()).hexdigest(),
            })
            write_json(run_dir / "comparison.json", report)
            write_json(state, report)
            print(json.dumps(report, ensure_ascii=False, indent=2))


def main():
    parser = argparse.ArgumentParser(description="Latih kandidat dari kontribusi Neon yang disetujui.")
    parser.add_argument("--data", type=Path, default=LOCKED_DATA / "20261210-014920/dataset")
    parser.add_argument(
        "--manifest", type=Path,
        default=LOCKED_DATA / "20261210-023227-T4/workspace/hasil/colab-t4/manifest.json",
    )
    parser.add_argument("--output", type=Path, default=ROOT / "artifacts/retraining")
    parser.add_argument("--epochs", type=int, default=20)
    parser.add_argument("--threads", type=int, default=4)
    parser.add_argument("--baseline-only", action="store_true")
    args = parser.parse_args()
    if args.epochs < 1 or args.threads < 1:
        parser.error("Epoch dan jumlah thread harus positif.")
    try:
        run(args)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Gagal: {error}\n")


if __name__ == "__main__":
    main()
