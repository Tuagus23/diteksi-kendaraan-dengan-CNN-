"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Play } from "lucide-react";
import { Button } from "@animate-ui/react/primitives/buttons/button";

type Scores = { macro_f1: number; per_class: Record<"bus" | "car" | "motorbike", { f1: number }> };
type TrainingStatus = {
  job: { status: "running" | "completed" | "failed" | "skipped"; detail: string | null } | null;
  report: { baseline: Scores; candidate: Scores; test_photos: number; status: string } | null;
  launchUrl: string | null;
};

const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 2 });
const metrics = [["bus", "Bus"], ["car", "Mobil"], ["motorbike", "Motor"]] as const;
const endpoint = "/api/retraining";

export function RetrainingPanel() {
  const [status, setStatus] = useState<TrainingStatus | null>(null);
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [launchMessage, setLaunchMessage] = useState("");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      if (response.status === 401) {
        setStatus(null);
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail);
      setStatus(data);
      setError("");
      if (data.job?.status === "running") setLaunchMessage("");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Status pelatihan gagal dibaca.");
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  const signedIn = status !== null;
  useEffect(() => {
    if (!signedIn) return;
    const interval = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(interval);
  }, [refresh, signedIn]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      if (!response.ok) throw new Error((await response.json()).detail);
      setCode("");
      await refresh();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Akses admin gagal dibuka.");
    } finally {
      setSubmitting(false);
    }
  }

  const job = status?.job;
  const report = status?.report;
  return (
    <section className="experiment-panel retraining-section" id="latih-ulang" aria-labelledby="retraining-title">
      <div className="panel-title">
        <h2 id="retraining-title">Latih ulang model</h2>
      </div>
      {checking && <p className="muted small" role="status">Memeriksa akses admin…</p>}
      {!checking && !signedIn && (
        <form className="retraining-auth" onSubmit={signIn}>
          <div>
            <label htmlFor="lajur-admin-code">Kode admin</label>
            <input id="lajur-admin-code" type="password" autoComplete="current-password" value={code}
              aria-describedby="retraining-code-help" maxLength={64} required onChange={(event) => setCode(event.target.value)} />
            <p id="retraining-code-help" className="field-help">Ambil kode lewat pintasan Admin Lajur di desktop.</p>
          </div>
          <Button type="submit" className="button secondary" disabled={submitting}>
            {submitting ? "Memeriksa…" : "Masuk"}
          </Button>
        </form>
      )}
      {signedIn && (
        <>
          <p className="muted small">Gunakan tombol ini dari laptop yang sudah terhubung. Foto berlabel yang disetujui di Neon akan masuk ke data latih.</p>
          <div className="training-actions">
            {status.launchUrl && !error ? (
              <a className="button primary" href={status.launchUrl} onClick={() =>
                setLaunchMessage("Jika browser meminta izin, pilih Buka Lajur. Status menyusul saat laptop mengambil permintaan.")
              }>
                <Play aria-hidden="true" /> Latih ulang sekarang
              </a>
            ) : (
              <Button className="button primary" type="button" disabled>
                {job?.status === "running" ? "Pelatihan berjalan" : "Latih ulang sekarang"}
              </Button>
            )}
            <Button className="button secondary" type="button" onClick={() => void refresh()}>Segarkan status</Button>
          </div>
          <p className="retraining-status" role="status">
            {launchMessage || job?.detail || (job?.status === "running" ? "Laptop sedang menjalankan pelatihan." : "Siap menerima permintaan pelatihan.")}
          </p>
          {report && (
            <div className="table-scroll model-table retraining-metrics" role="region" tabIndex={0}
              aria-label="Perbandingan klasifikasi kendaraan">
              <table>
                <caption>Hasil terakhir pada {report.test_photos} foto uji</caption>
                <thead><tr><th scope="col">Metrik</th><th scope="col">Model web</th><th scope="col">Kandidat</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Macro-F1</th><td>{percent.format(report.baseline.macro_f1)}</td><td>{percent.format(report.candidate.macro_f1)}</td></tr>
                  {metrics.map(([key, label]) => (
                    <tr key={key}><th scope="row">F1 {label}</th><td>{percent.format(report.baseline.per_class[key].f1)}</td><td>{percent.format(report.candidate.per_class[key].f1)}</td></tr>
                  ))}
                </tbody>
              </table>
              <p className="small">{report.status === "ready_for_review" ? "Kandidat siap ditinjau." : "Kandidat belum memenuhi syarat pembaruan."}</p>
            </div>
          )}
        </>
      )}
      {error && <p className="field-help retraining-error" role="alert">{error}</p>}
    </section>
  );
}
