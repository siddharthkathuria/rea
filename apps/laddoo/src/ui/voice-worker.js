import { env, pipeline } from "@huggingface/transformers";

env.backends.onnx.wasm.wasmPaths = new URL(
  "ort/",
  self.location.origin + "/",
).href;
env.backends.onnx.wasm.numThreads = 1;

let model;
const load = () => {
  model ??= pipeline(
    "automatic-speech-recognition",
    "onnx-community/whisper-tiny.en",
    {
      dtype: "q8",
      device: "wasm",
      progress_callback: (step) => {
        if (step.status === "progress" && step.total > 1e6)
          self.postMessage({ progress: step.loaded / step.total });
      },
    },
  ).catch((error) => {
    model = null;
    throw error;
  });
  return model;
};

self.onmessage = async ({ data: { id, audio } }) => {
  try {
    const listen = await load();
    const { text } = audio ? await listen(audio) : { text: "" };
    self.postMessage({
      id,
      text: text.replace(/\[[^\]]*\]|\([^)]*\)/g, "").trim(),
    });
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
