export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
    : "https://lajur-deteksi-kendaraan.vercel.app");
export const REPOSITORY_URL =
  "https://github.com/Tuagus23/diteksi-kendaraan-dengan-CNN-";
export const siteDescription =
  "Ruang riset kendaraan. Temukan kendaraan di foto atau kenali jenis satu kendaraan.";
