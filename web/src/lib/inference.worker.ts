import { env, InferenceSession, Tensor } from "onnxruntime-web/wasm";
import type {
  BrowserMode,
  BrowserResult,
  InferenceMessage,
  InferenceRequest,
  InferenceResponse,
} from "./types";
import { CLASSIFICATION_CLASSES, CLASSIFICATION_MODEL } from "./types";
import { detect } from "./detection";

type WorkerScope = {
  location: { origin: string };
  postMessage: (data: InferenceResponse) => void;
  addEventListener: (
    type: "message",
    listener: (event: MessageEvent<InferenceMessage>) => void,
  ) => void;
};
const scope = self as unknown as WorkerScope;
const model = {
  detection: { size: 320, filename: "detector-int8.onnx" },
  classification: { size: 224, filename: CLASSIFICATION_MODEL.filename },
};
env.wasm.numThreads = 1;
env.wasm.initTimeout = 30000;
const runtimeUrl = new URL("/runtime/ort-wasm-simd-threaded.mjs", scope.location.origin);
runtimeUrl.searchParams.set("v", env.versions.web ?? "");
env.wasm.wasmPaths = {
  mjs: runtimeUrl.href,
};
const wasmUrl = new URL(runtimeUrl.href);
wasmUrl.pathname = wasmUrl.pathname.replace(/\.mjs$/, ".wasm");

async function download(url: string | URL) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Model asset returned HTTP ${response.status}`);
  return response.arrayBuffer();
}

let runtime: Promise<void> | undefined;
function loadRuntime() {
  runtime ??= download(wasmUrl)
    .then((binary) => {
      env.wasm.wasmBinary = binary;
    })
    .catch((error) => {
      runtime = undefined;
      throw error;
    });
  return runtime;
}

const sessions = new Map<BrowserMode, Promise<InferenceSession>>();
function sessionFor(mode: BrowserMode) {
  const current = sessions.get(mode);
  if (current) return current;

  // ONNX Runtime fetches URL-based models only after its WebAssembly backend starts.
  const weightsUrl = new URL(
    `/models/${model[mode].filename}?schema=2`,
    scope.location.origin,
  );
  const ready = Promise.all([download(weightsUrl), loadRuntime()])
    .then(async ([weights]) => {
      const session = await InferenceSession.create(new Uint8Array(weights), {
        executionProviders: ["wasm"],
      });
      delete env.wasm.wasmBinary;
      return session;
    })
    .catch((error) => {
      sessions.delete(mode);
      throw error;
    });
  sessions.set(mode, ready);
  return ready;
}
async function run({
  id,
  mode,
  width,
  height,
  pixels,
  scoreThreshold,
}: InferenceRequest) {
  try {
    scope.postMessage({ id, status: "loading" });
    const session = await sessionFor(mode);
    scope.postMessage({ id, status: "analyzing" });
    const size = model[mode].size;
    const tensor = new Tensor("float32", pixels, [1, 3, size, size]);
    try {
      const tensors = await session.run({ image: tensor });
      try {
        const result: BrowserResult = { mode, width, height };
        if (mode === "detection")
          result.detections = detect(
            tensors.boxes.data as Float32Array,
            tensors.scores.data as Float32Array,
            scoreThreshold,
          );
        else
          result.scores = CLASSIFICATION_CLASSES
            .map((label, index) => ({
              label,
              score: Number(tensors.scores.data[index]),
            }))
            .sort((a, b) => b.score - a.score);
        scope.postMessage({ id, result });
      } finally {
        Object.values(tensors).forEach((output) => output.dispose());
      }
    } finally {
      tensor.dispose();
    }
  } catch {
    scope.postMessage({
      id,
      error:
        "Model belum dapat dijalankan. Periksa koneksi, muat ulang halaman, lalu coba lagi.",
    });
  }
}
let queue = Promise.resolve();
scope.addEventListener("message", (event) => {
  const request = event.data;
  if ("prepare" in request) {
    void sessionFor(request.prepare).catch(() => {
      // A later analysis can retry a failed download.
    });
    return;
  }
  queue = queue.then(() => run(request));
});
