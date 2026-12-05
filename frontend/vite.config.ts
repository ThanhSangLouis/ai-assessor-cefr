// D115: Vite builds each React screen into src/aicefr/api/static/app/, where FastAPI
// already serves /static. File names carry no hash: the Jinja helper asset() adds the
// file's mtime as ?v=, the same cache-busting every other static file uses.
//
// React Compiler (1.0, through Babel) memoises components and values at build time,
// so the code carries no hand-written useMemo / useCallback.
import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const out = fileURLToPath(new URL("../src/aicefr/api/static/app", import.meta.url));

export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  build: {
    outDir: out,
    emptyOutDir: true,
    target: "es2022",
    sourcemap: false,
    cssCodeSplit: false,
    rolldownOptions: {
      input: { admin: fileURLToPath(new URL("src/admin/main.tsx", import.meta.url)) },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "[name].js",
        // One stylesheet for the one entry, named after it like the script.
        assetFileNames: (asset) => ((asset.names?.[0] ?? "").endsWith(".css") ? "admin.css" : "[name][extname]"),
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
