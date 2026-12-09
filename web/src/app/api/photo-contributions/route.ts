import { createHash } from "node:crypto";
import { put } from "@vercel/blob";
import sharp from "sharp";
import {
  completePhotoContribution,
  logDatabaseError,
  photoContributionsConfigured,
  reservePhotoContribution,
} from "@/lib/database";
import {
  CLASSIFICATION_MODEL,
  isClassificationClass,
  PHOTO_CONTRIBUTION_CONSENT,
  PHOTO_CONTRIBUTION_MAX_BYTES,
  PHOTO_CONTRIBUTION_MAX_EDGE,
} from "@/lib/types";

export const runtime = "nodejs";

const headers = { "Cache-Control": "no-store" };
const invalid = "Lengkapi kelas yang benar dan persetujuan sebelum mengirim.";
const tooLarge = "Foto terlalu besar untuk kontribusi. Coba foto yang lebih kecil.";

function errorResponse(detail: string, status: number) {
  return Response.json({ detail }, { status, headers });
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin !== url.origin && (!host || origin !== `${url.protocol}//${host}`))
    return errorResponse("Kirim kontribusi dari halaman Lajur.", 403);

  if (
    Number(request.headers.get("content-length")) >
    PHOTO_CONTRIBUTION_MAX_BYTES + 16_384
  )
    return errorResponse(tooLarge, 413);

  const form = await request.formData().catch(() => null);
  if (!form) return errorResponse("Unggahan foto tidak dapat dibaca.", 400);

  const id = form.get("id");
  const file = form.get("photo");
  const prediction = form.get("prediction");
  const correctedClass = form.get("correctedClass");
  const scoreText = form.get("score");
  const score = typeof scoreText === "string" && scoreText.trim()
    ? Number(scoreText)
    : NaN;
  if (
    typeof id !== "string" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id) ||
    form.get("consent") !== PHOTO_CONTRIBUTION_CONSENT ||
    form.get("modelVersion") !== CLASSIFICATION_MODEL.version ||
    !isClassificationClass(prediction) ||
    !isClassificationClass(correctedClass) ||
    !Number.isFinite(score) || score < 0 || score > 1
  )
    return errorResponse(invalid, 400);

  if (!(file instanceof File) || file.type !== "image/jpeg" || !file.size)
    return errorResponse("Foto kontribusi harus berupa JPG.", 400);
  if (file.size > PHOTO_CONTRIBUTION_MAX_BYTES) return errorResponse(tooLarge, 413);
  if (!photoContributionsConfigured())
    return errorResponse("Penyimpanan kontribusi sedang tidak tersedia.", 503);

  let image: Buffer;
  try {
    const input = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: PHOTO_CONTRIBUTION_MAX_EDGE ** 2,
    });
    if ((await input.metadata()).format !== "jpeg")
      return errorResponse("Berkas foto bukan JPG yang valid.", 400);
    image = await input.rotate().resize({
      width: PHOTO_CONTRIBUTION_MAX_EDGE,
      height: PHOTO_CONTRIBUTION_MAX_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    }).jpeg({ quality: 90 }).toBuffer();
  } catch {
    return errorResponse("JPG kontribusi tidak dapat dibuka.", 400);
  }
  if (image.length > PHOTO_CONTRIBUTION_MAX_BYTES)
    return errorResponse(tooLarge, 413);

  const blobPath = `classification-contributions/${id}.jpg`;
  try {
    // Vercel overwrites this header before forwarding the request.
    const network = request.headers.get("x-vercel-forwarded-for") ?? "local";
    const reservation = await reservePhotoContribution({
      id,
      blobPath,
      sha256: createHash("sha256").update(image).digest("hex"),
      bytes: image.length,
      modelVersion: CLASSIFICATION_MODEL.version,
      prediction,
      score,
      correctedClass,
      consentVersion: PHOTO_CONTRIBUTION_CONSENT,
    }, network);

    if (!reservation)
      return errorResponse("Batas kontribusi harian tercapai. Coba lagi besok.", 429);
    if (!reservation.same_submission)
      return errorResponse("Analisis ulang foto sebelum mengirim koreksi baru.", 409);
    if (!reservation.uploaded) {
      // Keep the same object on retry if the database update failed after upload.
      await put(blobPath, image, {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "image/jpeg",
        abortSignal: AbortSignal.timeout(20_000),
      });
      await completePhotoContribution(id);
    }
    return Response.json({ id }, { headers });
  } catch (error) {
    logDatabaseError("photo-contribution", error);
    return errorResponse("Foto belum tersimpan. Coba kirim kembali.", 503);
  }
}
