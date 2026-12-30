import { cpSync, readdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

const root = resolve(import.meta.dirname, "src/app");

export default defineConfig({
  root,
  publicDir: resolve(import.meta.dirname, "src/public"),
  worker: { format: "es" },
  build: {
    outDir: resolve(import.meta.dirname, "dist/app"),
    emptyOutDir: true,
    target: "esnext",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: [resolve(root, "pet.html"), resolve(root, "kennel.html")],
    },
  },
  plugins: [
    {
      name: "speech-runtime",
      closeBundle() {
        const out = resolve(import.meta.dirname, "dist/app");
        for (const file of readdirSync(resolve(out, "assets")))
          if (file.endsWith(".wasm")) rmSync(resolve(out, "assets", file));
        for (const kind of ["mjs", "wasm"])
          cpSync(
            resolve(
              import.meta.dirname,
              `node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.${kind}`,
            ),
            resolve(out, `ort/ort-wasm-simd-threaded.asyncify.${kind}`),
          );
      },
    },
  ],
});
