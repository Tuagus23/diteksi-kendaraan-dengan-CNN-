"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@animate-ui/react/primitives/buttons/button";
import { api } from "@/lib/api";
import {
  CLASSIFICATION_CLASSES,
  CLASSIFICATION_MODEL,
  isClassificationClass,
  PHOTO_CONTRIBUTION_CONSENT,
  PHOTO_CONTRIBUTION_MAX_BYTES,
  PHOTO_CONTRIBUTION_MAX_EDGE,
  VEHICLE_LABELS,
  type ClassificationClass,
} from "@/lib/types";

async function contributionJpeg(file: File) {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const scale = Math.min(1, PHOTO_CONTRIBUTION_MAX_EDGE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Browser belum bisa menyiapkan salinan foto.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpg = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9),
    );
    if (!jpg || jpg.type !== "image/jpeg" || jpg.size > PHOTO_CONTRIBUTION_MAX_BYTES)
      throw new Error("Salinan foto belum bisa dibuat. Coba foto yang lebih kecil.");
    return jpg;
  } finally {
    image.close();
  }
}

export function PhotoContribution({
  file,
  prediction,
  score,
}: {
  file: File;
  prediction: ClassificationClass;
  score: number;
}) {
  const [correctedClass, setCorrectedClass] = useState("");
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");
  const attempt = useRef<{ id: string; correctedClass: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!consent || !isClassificationClass(correctedClass) || sending || receipt) return;

    setSending(true);
    setError("");
    try {
      if (attempt.current?.correctedClass !== correctedClass)
        attempt.current = { id: crypto.randomUUID(), correctedClass };
      const form = new FormData();
      form.set("id", attempt.current.id);
      form.set("photo", await contributionJpeg(file), "contribution.jpg");
      form.set("prediction", prediction);
      form.set("score", String(score));
      form.set("correctedClass", correctedClass);
      form.set("modelVersion", CLASSIFICATION_MODEL.version);
      form.set("consent", PHOTO_CONTRIBUTION_CONSENT);
      const saved = await api<{ id: string }>("/photo-contributions", {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(45_000),
      });
      setReceipt(saved.id);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Kontribusi belum tersimpan.");
    } finally {
      setSending(false);
    }
  }

  return (
    <details className="photo-contribution model-details">
      <summary>Sumbangkan foto untuk pelatihan</summary>
      {receipt ? (
        <p className="contribution-receipt" role="status">
          Foto dan kelas pilihanmu tersimpan untuk ditinjau.
          <span>ID kontribusi <code>{receipt}</code></span>
        </p>
      ) : (
        <form className="contribution-form" onSubmit={submit} aria-busy={sending}>
          <p className="field-help">
            Pilih kelas yang benar. Kirim foto yang boleh kamu bagikan dan hindari
            wajah atau nomor pelat yang terlihat.
          </p>
          <label>
            <span>Kelas kendaraan yang benar</span>
            <select
              value={correctedClass}
              onChange={(event) => setCorrectedClass(event.target.value)}
              disabled={sending}
              required
            >
              <option value="">Pilih kelas</option>
              {CLASSIFICATION_CLASSES.map((label) => (
                <option key={label} value={label}>{VEHICLE_LABELS[label]}</option>
              ))}
            </select>
          </label>
          <label className="confirmation">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              disabled={sending}
              required
            />
            <span>
              Saya setuju salinan JPG, prediksi, dan kelas pilihan saya disimpan
              secara privat untuk ditinjau dan digunakan dalam pelatihan model.
            </span>
          </label>
          <Button
            type="submit"
            className="button secondary"
            disabled={sending || !consent || !correctedClass}
          >
            {sending ? "Mengirim kontribusi…" : "Kirim kontribusi"}
          </Button>
          {error && <p className="contribution-error" role="alert">{error}</p>}
        </form>
      )}
    </details>
  );
}
