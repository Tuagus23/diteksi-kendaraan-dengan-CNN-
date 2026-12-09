"use client";
import { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Check,
  Copy,
  Download,
  FlaskConical,
  RefreshCw,
  Terminal,
} from "lucide-react";
import { Button } from "@animate-ui/react/primitives/buttons/button";
import {
  CopyButton,
  CopyButtonIcon,
} from "@animate-ui/react/primitives/buttons/copy";
import { useDatabase } from "./providers";
import { downloadFile } from "@/lib/api";
const protocol = [
  [
    "Pembagian data",
    "Target 70 / 15 / 15 berdasarkan grup sumber. Hash identik berada pada split yang sama.",
  ],
  ["Klasifikasi kendaraan", "Macro-F1, recall per kelas, dan confusion matrix."],
  ["Atribut kendaraan", "Accuracy, macro-F1, dan confusion matrix per head."],
  [
    "Uji eksternal Bali",
    "Lokasi atau hari baru, tanpa hash maupun grup yang bertumpang tindih.",
  ],
];
export function ResearchWorkspace() {
  const { databaseState, databaseHealth, refresh } =
    useDatabase();
  const [target, setTarget] = useState("attributes"),
    [epochs, setEpochs] = useState("10"),
    [runName, setRunName] = useState("run-01"),
    [copied, setCopied] = useState(false);
  const rows = [
    [
      "Deteksi kendaraan",
      "SSDLite320 · bobot COCO INT8",
      "Siap di browser · 4 jenis kendaraan",
      true,
    ],
    [
      "Klasifikasi foto",
      "CNN kustom · bobot demo lama",
      "Siap di browser · bus, mobil, motor",
      true,
    ],
    [
      "Merek / model / warna",
      "MobileNetV3 · single atau multi-task",
      "Eksperimen Colab · perlu label atribut",
      false,
    ],
    [
      "Administrasi sintetis",
      "Neon Postgres · Next.js API",
      databaseState === "online"
        ? `Terhubung · ${databaseHealth?.records ?? 0} rekaman sintetis`
        : databaseState === "checking"
          ? "Memeriksa database…"
          : "Database belum terhubung",
      databaseState === "online",
    ],
  ] as const;
  const epochCount = Math.max(1, Math.min(1000, Number(epochs) || 10));
  const safeRun = runName.replace(/[^a-zA-Z0-9_-]/g, "") || "run-01";
  const command = `python -m research.training train --task attributes${["make", "model", "color"].includes(target) ? ` --heads ${target}` : ""} --data data/bali --manifest data/bali/manifest.jsonl --output artifacts/research/runs/${target}-${safeRun} --epochs ${epochCount}`;
  function schema() {
    downloadFile(
      JSON.stringify({
        path: "images/frame_001.jpg",
        group: "camera01_session01_vehicle01",
        vehicle_bbox: [20, 30, 600, 450],
        vehicle_type: "car",
        make: "Toyota",
        model: "Avanza",
        color: "white",
        quality_flags: ["day"],
        example_only: true,
      }) + "\n",
      "contoh-anotasi.jsonl",
      "application/x-ndjson",
    );
  }
  return (
    <>
      <section className="models-section" aria-labelledby="models-title">
        <div className="section-heading">
          <div>
            <h2 id="models-title">Ketersediaan model</h2>
            <p>
              Baseline publik dapat dipakai langsung. Model khusus Bali
              membutuhkan dataset beranotasi.
            </p>
          </div>
          <Button
            className="button secondary"
            onClick={() => void refresh()}
            disabled={databaseState === "checking"}
          >
            <RefreshCw aria-hidden="true" />
            {databaseState === "checking" ? "Memeriksa…" : "Periksa Neon"}
          </Button>
        </div>
        <div
          className="table-scroll model-table"
          role="region"
          tabIndex={0}
          aria-label="Ketersediaan modul riset"
        >
          <table>
            <thead>
              <tr>
                <th scope="col">Modul</th>
                <th scope="col">Metode</th>
                <th scope="col">Ketersediaan</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([module, method, status, ready]) => (
                <tr key={module}>
                  <td>{module}</td>
                  <td>{method}</td>
                  <td>
                    <span className="model-state" data-ready={ready}>
                      {status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="research-columns">
        <section className="experiment-panel" aria-labelledby="training-title">
          <div className="panel-title">
            <h2 id="training-title">Siapkan eksperimen</h2>
            <FlaskConical aria-hidden="true" />
          </div>
          <p className="muted small">
            Pilih target, atur epoch, lalu salin perintah. Jalankan dari
            direktori proyek setelah dataset dan manifest siap.
          </p>
          <div className="training-fields">
            <div>
              <label htmlFor="training-task">Target pelatihan</label>
              <select
                id="training-task"
                value={target}
                onChange={(event) => {
                  setTarget(event.target.value);
                  setCopied(false);
                }}
              >
                <option value="attributes">
                  CNN multi-task: merek, model, warna
                </option>
                <option value="make">CNN single-task: merek</option>
                <option value="model">CNN single-task: model</option>
                <option value="color">CNN single-task: warna</option>
              </select>
            </div>
            <div>
              <label htmlFor="training-epochs">Epoch</label>
              <input
                id="training-epochs"
                type="number"
                min={1}
                max={1000}
                value={epochs}
                onChange={(event) => {
                  setEpochs(event.target.value);
                  setCopied(false);
                }}
              />
            </div>
            <div className="run-name-field">
              <label htmlFor="run-name">Nama percobaan</label>
              <input
                id="run-name"
                value={runName}
                maxLength={60}
                pattern="[A-Za-z0-9_-]+"
                onChange={(event) => {
                  setRunName(event.target.value);
                  setCopied(false);
                }}
                aria-describedby="run-name-help"
              />
              <p id="run-name-help" className="field-help">
                Gunakan nama berbeda untuk menyimpan tiap percobaan.
              </p>
            </div>
          </div>
          <div className="code-heading">
            <Terminal aria-hidden="true" />
            Perintah pelatihan
          </div>
          <pre tabIndex={0} aria-label="Perintah pelatihan">
            <code>{command}</code>
          </pre>
          <div className="training-actions">
            <CopyButton
              className="button primary"
              content={command}
              copied={copied}
              onCopiedChange={setCopied}
            >
              <CopyButtonIcon
                icon={<Copy aria-hidden="true" />}
                copiedIcon={<Check aria-hidden="true" />}
              />
              <span>{copied ? "Tersalin" : "Salin perintah"}</span>
            </CopyButton>
            <Button className="button quiet" onClick={schema}>
              <Download aria-hidden="true" />
              Contoh anotasi
            </Button>
          </div>
          <p className="copy-status" role="status" aria-live="polite">
            {copied
              ? "Perintah disalin. Siapkan dataset dan manifest sebelum menjalankannya."
              : ""}
          </p>
        </section>
        <section className="protocol-panel" aria-labelledby="protocol-title">
          <div className="panel-title">
            <h2 id="protocol-title">Protokol pengujian</h2>
            <BookOpen aria-hidden="true" />
          </div>
          <dl className="detail-list">
            {protocol.map(([title, content]) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{content}</dd>
              </div>
            ))}
          </dl>
          <Link className="guide-link" href="/panduan">
            <BookOpen aria-hidden="true" />
            Baca panduan riset
          </Link>
          <p className="muted small">
            Dataset tiga kelas arsip tidak memiliki label merek, model, atau warna.
          </p>
        </section>
      </div>
    </>
  );
}
