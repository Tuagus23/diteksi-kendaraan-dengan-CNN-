import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { database, databaseConfigured, logDatabaseError } from "@/lib/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cookie = "lajur_retraining";
const seconds = () => Math.floor(Date.now() / 1000);
const sessionSeconds = 8 * 60 * 60;

function adminKey() {
  const key = process.env.LAJUR_RETRAIN_ADMIN_KEY;
  return key && /^[a-f0-9]{64}$/.test(key) ? key : undefined;
}

function sign(key: string, scope: string, value: string) {
  return createHmac("sha256", key).update(scope + "\n" + value).digest("hex");
}

function matches(a: string, b: string) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const key = adminKey();
  if (!key) return json({ detail: "Akses admin belum tersedia." }, 503);
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return json({ detail: "Buka halaman Eksperimen untuk masuk." }, 403);
  const body = await request.json().catch(() => null);
  if (typeof body?.code !== "string" || !/^[a-f0-9]{64}$/.test(body.code) || !matches(body.code, key))
    return json({ detail: "Kode admin tidak cocok." }, 401);

  const expires = String(seconds() + sessionSeconds);
  const response = json({ ok: true });
  response.cookies.set(cookie, expires + "." + sign(key, "session", expires), {
    secure: request.nextUrl.protocol === "https:",
    httpOnly: true,
    sameSite: "strict",
    path: "/api/retraining",
    maxAge: sessionSeconds,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const key = adminKey();
  if (!key || !databaseConfigured()) return json({ detail: "Panel pelatihan belum tersedia." }, 503);
  const session = request.cookies.get(cookie)?.value.match(/^(\d{10})\.([a-f0-9]{64})$/);
  if (!session || Number(session[1]) <= seconds() || !matches(session[2], sign(key, "session", session[1])))
    return json({ detail: "Masuk dengan kode admin." }, 401);

  try {
    const sql = database();
    const [jobs, reports] = await sql.transaction([
      sql`SELECT id, CASE WHEN status='running' AND lease_until < now() THEN 'failed'
                         ELSE status END AS status,
               CASE WHEN status='running' AND lease_until < now() THEN 'Koneksi ke laptop terputus.'
                    ELSE detail END AS detail
          FROM lajur.retraining_jobs ORDER BY started_at DESC LIMIT 1`,
      sql`SELECT report FROM lajur.retraining_jobs
            WHERE status='completed' ORDER BY finished_at DESC LIMIT 1`,
    ]);
    const job = jobs[0] ?? null;
    let launchUrl = null;
    if (job?.status !== "running") {
      const id = randomUUID();
      const expires = session[1];
      const signature = sign(key, "launch", id + "/" + expires);
      launchUrl = "lajur-retrain://start/" + id + "/" + expires + "/" + signature;
    }
    return json({ job, report: reports[0]?.report ?? null, launchUrl });
  } catch (error) {
    logDatabaseError("retraining-status", error);
    return json({ detail: "Status pelatihan belum dapat dibaca. Coba lagi." }, 503);
  }
}
