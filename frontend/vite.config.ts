// D115: Vite builds each React screen into src/aicefr/api/static/app/, where FastAPI
// already serves /static. Entry files carry no hash: the Jinja helper asset() adds the
// file's mtime as ?v=, the same cache-busting every other static file uses. The
// chunks an entry loads itself (shared code, one student screen each) are named by
// content hash instead, since no template links them to version them.
//
// React Compiler (1.0, through Babel) memoises components and values at build time,
// so the code carries no hand-written useMemo / useCallback.
import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const out = fileURLToPath(new URL("../src/aicefr/api/static/app", import.meta.url));

export default defineConfig({
  // Where FastAPI serves the build: the preload hints an entry writes for its
  // chunks are absolute, and without this they ask for /<chunk>.js and get a 404.
  // Chỉ khi build: vitest 5 hỏng module khi `base` khác "/".
  base: process.env.VITEST ? "/" : "/static/app/",
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  build: {
    outDir: out,
    emptyOutDir: true,
    target: "es2022",
    sourcemap: false,
    cssCodeSplit: false,
    rolldownOptions: {
      input: {
        admin: fileURLToPath(new URL("src/admin/main.tsx", import.meta.url)),
        // The student screens (SCRUM-171, SCRUM-208); their CSS stays in static/.
        student: fileURLToPath(new URL("src/student/main.tsx", import.meta.url)),
        // The teacher forms (SCRUM-172): classes, the prompt bank, paths and lessons.
        teacher: fileURLToPath(new URL("src/teacher/main.tsx", import.meta.url)),
        // D136: the frame of every page, loaded first, and the visitor's pages.
        shell: fileURLToPath(new URL("src/shell/main.tsx", import.meta.url)),
        public: fileURLToPath(new URL("src/public/main.tsx", import.meta.url)),
      },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "[name]-[hash].js",
        // One stylesheet, the admin page's (the student screens import none).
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
