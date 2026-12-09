export type VehicleType = "bus" | "car" | "motorbike" | "truck" | "unknown";
export const CLASSIFICATION_CLASSES = ["bus", "car", "motorbike"] as const;
export type ClassificationClass = (typeof CLASSIFICATION_CLASSES)[number];
export const CLASSIFICATION_MODEL = {
  filename: "classifier-cnn.onnx",
  version: "classifier-cnn-7dd964680f60",
} as const;
export const PHOTO_CONTRIBUTION_CONSENT = "vehicle-training-v1";
export const PHOTO_CONTRIBUTION_MAX_BYTES = 2_000_000;
export const PHOTO_CONTRIBUTION_MAX_EDGE = 1600;

export function isClassificationClass(
  value: unknown,
): value is ClassificationClass {
  return CLASSIFICATION_CLASSES.some((label) => label === value);
}

export type Engine = "detection" | "classification";
export type BrowserMode = Engine;
export type Box = [number, number, number, number];
export type Vehicle = {
  label: VehicleType;
  score: number | null;
  box?: Box;
};
export type PhotoResult = {
  width: number;
  height: number;
  objects: Vehicle[];
};
export type BrowserResult = {
  mode: BrowserMode;
  width: number;
  height: number;
  detections?: Array<Vehicle & { box: Box }>;
  scores?: Array<Vehicle & { score: number }>;
};
export type InferenceRequest = {
  id: number;
  mode: BrowserMode;
  width: number;
  height: number;
  pixels: Float32Array;
  scoreThreshold?: number;
};
export type InferenceMessage = InferenceRequest | { prepare: BrowserMode };
export type InferenceResponse = {
  id: number;
  status?: "loading" | "analyzing";
  error?: string;
  result?: BrowserResult;
};
export type AdminRecord = {
  make: string;
  model: string;
  vehicle_type: VehicleType;
  color: string;
  annual_tax_status: string;
  annual_tax_due: string;
  annual_validation_status: string;
  annual_validation_until: string;
  stnk_status: string;
  stnk_valid_until: string;
};
export type Verification = {
  decision: "MATCH" | "REVIEW" | "NO_MATCH";
  reason: string;
  record?: AdminRecord | null;
  mismatches: string[];
  source?: "NEON_SYNTHETIC_DATABASE";
  official?: false;
};
export type DatabaseHealth = {
  status: "connected";
  provider: "neon";
  data_source: "synthetic";
  records: number;
  official_connected: false;
};
export const VEHICLE_LABELS: Record<VehicleType, string> = {
  bus: "Bus",
  car: "Mobil",
  motorbike: "Motor",
  truck: "Truk",
  unknown: "Belum teridentifikasi",
};
export const COLOR_LABELS: Record<string, string> = {
  white: "Putih",
  black: "Hitam",
  blue: "Biru",
  silver: "Perak",
  red: "Merah",
  unknown: "Belum diketahui",
};
export const percentage = (value?: number | null) =>
  value == null
    ? "Belum tersedia"
    : new Intl.NumberFormat("id-ID", {
        style: "percent",
        maximumFractionDigits: 1,
      }).format(value);
