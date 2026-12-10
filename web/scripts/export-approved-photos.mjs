import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";
import { get } from "@vercel/blob";

const [mode, directory] = process.argv.slice(2);
const classes = new Set(["bus", "car", "motorbike"]);
const maxBytes = 2_000_000;

try {
  if (!process.env.DATABASE_URL) throw new Error("NEON_NOT_CONFIGURED");
  const sql = neon(process.env.DATABASE_URL, {
    fetchOptions: { signal: AbortSignal.timeout(15_000), cache: "no-store" },
  });
  const rows = await sql`SELECT id::text, blob_path AS path, sha256, image_bytes AS bytes,
                                corrected_class AS label
                         FROM lajur.photo_contributions
                         WHERE uploaded_at IS NOT NULL AND review_status = 'approved'
                           AND consent_version = 'vehicle-training-v1'
                         ORDER BY id`;

  if (mode === "snapshot") {
    process.stdout.write(JSON.stringify(rows));
  } else if (mode === "download" && directory) {
    if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("BLOB_NOT_CONFIGURED");
    if (JSON.stringify(JSON.parse(readFileSync(0, "utf8"))) !== JSON.stringify(rows))
      throw new Error("APPROVALS_CHANGED");
    for (const row of rows) {
      if (!/^[a-f0-9-]{36}$/.test(row.id) ||
          row.path !== "classification-contributions/" + row.id + ".jpg" ||
          !/^[a-f0-9]{64}$/.test(row.sha256) || !classes.has(row.label) ||
          !Number.isInteger(row.bytes) || row.bytes < 1 || row.bytes > maxBytes) {
        throw new Error("INVALID_CONTRIBUTION");
      }
      const blob = await get(row.path, {
        access: "private", useCache: false, abortSignal: AbortSignal.timeout(30_000),
      });
      if (blob?.statusCode !== 200 || blob.blob.size !== row.bytes)
        throw new Error("MISSING_OR_CHANGED_BLOB");
      const data = Buffer.from(await new Response(blob.stream).arrayBuffer());
      if (data.length !== row.bytes || createHash("sha256").update(data).digest("hex") !== row.sha256)
        throw new Error("BLOB_INTEGRITY_CHECK_FAILED");
      await writeFile(join(directory, row.id + ".jpg"), data, { flag: "wx" });
    }
  } else {
    throw new Error("INVALID_MODE");
  }
} catch (error) {
  // Provider messages can include an authenticated request URL.
  const info = [error.code, error.message].find(
    (value) => typeof value === "string" && /^[A-Z_0-9]{1,50}$/.test(value),
  );
  console.error("Gagal membaca kontribusi Neon/Blob (" + (info || "PROVIDER_ERROR") + ").");
  process.exitCode = 1;
}
