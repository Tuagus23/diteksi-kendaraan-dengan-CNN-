import "server-only";
import { createHmac } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import type { ClassificationClass, DatabaseHealth } from "./types";
import type { VehicleDatabaseRecord } from "./verification";

const databaseUrl = () =>
  process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim();

export function databaseConfigured() {
  return Boolean(databaseUrl());
}
export function database(url = databaseUrl()) {
  if (!url) throw new Error("DATABASE_NOT_CONFIGURED");
  // Initialize on demand: builds do not query the database or expose this URL.
  return neon(url, {
    fetchOptions: { signal: AbortSignal.timeout(10000), cache: "no-store" },
  });
}
export type PhotoContribution = {
  id: string;
  blobPath: string;
  sha256: string;
  bytes: number;
  modelVersion: string;
  prediction: ClassificationClass;
  score: number;
  correctedClass: ClassificationClass;
  consentVersion: string;
};

export function photoContributionsConfigured() {
  return databaseConfigured() &&
    Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
}

export async function reservePhotoContribution(
  entry: PhotoContribution,
  network: string,
) {
  const url = databaseUrl();
  if (!url) throw new Error("DATABASE_NOT_CONFIGURED");
  const sql = database(url);
  const day = new Date().toISOString().slice(0, 10);
  const sourceKey = createHmac("sha256", url)
    .update(`lajur-photo-v1:${day}:${network}`)
    .digest("hex");
  const [, , rows] = await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${sourceKey}, 0))`,
    sql`INSERT INTO lajur.photo_contributions
          (id, blob_path, sha256, image_bytes, model_version, predicted_class,
           prediction_score, corrected_class, consent_version, source_day_key)
        SELECT ${entry.id}::uuid, ${entry.blobPath}, ${entry.sha256}, ${entry.bytes}::integer,
               ${entry.modelVersion}, ${entry.prediction}, ${entry.score}::double precision,
               ${entry.correctedClass}, ${entry.consentVersion}, ${sourceKey}
        WHERE (SELECT count(*) FROM lajur.photo_contributions
               WHERE source_day_key = ${sourceKey}) < 10
        ON CONFLICT (id) DO NOTHING`,
    sql`SELECT uploaded_at IS NOT NULL AS uploaded,
               (sha256 = ${entry.sha256}
                AND model_version = ${entry.modelVersion}
                AND predicted_class = ${entry.prediction}
                AND prediction_score = ${entry.score}
                AND corrected_class = ${entry.correctedClass}
                AND consent_version = ${entry.consentVersion}) AS same_submission
        FROM lajur.photo_contributions WHERE id = ${entry.id}::uuid`,
  ]);
  return rows[0] as { uploaded: boolean; same_submission: boolean } | undefined;
}

export async function completePhotoContribution(id: string) {
  await database()`UPDATE lajur.photo_contributions SET uploaded_at = now()
                   WHERE id = ${id}::uuid AND uploaded_at IS NULL`;
}
export async function findSyntheticVehicle(
  nrkb: string,
): Promise<VehicleDatabaseRecord | null> {
  const sql = database();
  const rows = await sql`
    SELECT nrkb, vehicle_type, make, model, color,
           annual_tax_due::text, annual_validation_until::text, stnk_valid_until::text
    FROM lajur.vehicle_records
    WHERE nrkb = ${nrkb} AND data_source = 'synthetic'
    LIMIT 1
  `;
  return (rows[0] as VehicleDatabaseRecord | undefined) ?? null;
}
export async function readDatabaseHealth(): Promise<DatabaseHealth> {
  const sql = database();
  const rows =
    await sql`SELECT count(*)::integer AS records FROM lajur.vehicle_records WHERE data_source = 'synthetic'`;
  return {
    status: "connected",
    provider: "neon",
    data_source: "synthetic",
    records: Number(rows[0].records),
    official_connected: false,
  };
}
export function logDatabaseError(operation: string, error: unknown) {
  // Raw driver errors can contain connection details. Log only the operation/code.
  const code =
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof error.code === "string" &&
    /^[A-Z0-9_]{1,40}$/.test(error.code)
      ? error.code
      : "QUERY_FAILED";
  console.error(`[database] ${operation}: ${code}`);
}
