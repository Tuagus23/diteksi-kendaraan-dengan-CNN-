import { createHmac, timingSafeEqual } from "node:crypto";
import { spawn } from "node:child_process";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";

const [uri, root, powershell] = process.argv.slice(2);
const key = process.env.LAJUR_RETRAIN_ADMIN_KEY;
const database = process.env.DATABASE_URL;
const ticket = uri?.match(
  /^lajur-retrain:\/\/start\/([0-9a-f-]{36})\/(\d{10})\/([a-f0-9]{64})\/?$/,
);
if (!ticket || !key || !database || Number(ticket[2]) <= Math.floor(Date.now() / 1000))
  throw new Error("Tiket pelatihan tidak berlaku.");

const [, id, expiry, signature] = ticket;
const expected = createHmac("sha256", key).update("launch\n" + id + "/" + expiry).digest();
if (!timingSafeEqual(expected, Buffer.from(signature, "hex")))
  throw new Error("Tiket pelatihan tidak valid.");

const sql = neon(database, { fetchOptions: { signal: AbortSignal.timeout(15000) } });
const [, claimed] = await sql.transaction([
  sql`UPDATE lajur.retraining_jobs SET status='failed', finished_at=now(),
                                     detail='Koneksi ke laptop terputus.'
      WHERE status='running' AND lease_until < now()`,
  sql`INSERT INTO lajur.retraining_jobs (id,status,lease_until)
      VALUES (${id}::uuid,'running',now()+interval '10 minutes')
      ON CONFLICT DO NOTHING RETURNING id`,
]);
if (!claimed.length) {
  console.log("Permintaan sudah dipakai atau pelatihan sedang berlangsung.");
  process.exit(0);
}

const started = Date.now();
const launcher = join(root, "scripts/run-lajur-retraining.ps1");
const results = join(root, "artifacts/retraining");
const keepLease = setInterval(async () => {
  try {
    await sql`UPDATE lajur.retraining_jobs SET lease_until=now()+interval '10 minutes'
              WHERE id=${id}::uuid AND status='running'`;
  } catch {
    console.error("Koneksi status harus dicoba lagi.");
  }
}, 60_000);

let status = "failed", detail = "Pelatihan berakhir sebelum laporan tersedia. Periksa log di laptop.";
let report = null;
try {
  console.log("Permintaan web diterima oleh laptop.");
  const code = await new Promise((resolve, reject) => {
    const childEnvironment = { ...process.env };
    delete childEnvironment.LAJUR_RETRAIN_ADMIN_KEY;
    const child = spawn(powershell, ["-NoProfile", "-File", launcher], {
      cwd: root, env: childEnvironment, windowsHide: true, stdio: "inherit",
    });
    child.once("error", reject);
    child.once("close", resolve);
  });
  if (code === 0) {
    const path = join(results, "last-completed.json");
    const info = await stat(path).catch(() => null);
    if (info && info.mtimeMs >= started) {
      const data = JSON.parse(await readFile(path, "utf8"));
      if (!data.baseline || !data.candidate) throw new Error("Metrik pelatihan belum lengkap.");
      report = {
        baseline: { macro_f1: data.baseline.macro_f1, per_class: data.baseline.per_class },
        candidate: { macro_f1: data.candidate.macro_f1, per_class: data.candidate.per_class },
        test_photos: data.test_photos,
        status: data.status,
      };
      status = "completed";
      detail = "Pelatihan selesai. Hasil perbandingan tersedia.";
    } else {
      status = "skipped";
      detail = "Pelatihan dilewati. Periksa foto yang sudah disetujui atau log pelatihan di laptop.";
    }
  }
} catch {
  console.error("Runner gagal atau laporan hasil belum lengkap.");
} finally {
  clearInterval(keepLease);
  await sql`UPDATE lajur.retraining_jobs
     SET status=${status}, finished_at=now(), detail=${detail}, report=${report && JSON.stringify(report)}::jsonb
   WHERE id=${id}::uuid AND status='running'`;
  console.log(detail);
}
