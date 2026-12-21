import { resolve } from "node:path";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";
import dts from "vite-plugin-dts";

export default defineConfig({
  plugins: [vue(), dts({ tsconfigPath: "./tsconfig.json", include: ["src"] })],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "src"),
    },
  },
  build: {
    lib: {
      entry: {
        index: resolve(import.meta.dirname, "src/index.ts"),
        client: resolve(import.meta.dirname, "src/components/FileGraph.vue"),
        markdown: resolve(import.meta.dirname, "src/markdown/index.ts"),
        build: resolve(import.meta.dirname, "src/build/index.ts"),
      },
      formats: ["es"],
      cssFileName: "style",
    },
    rollupOptions: {
      external: [
        "vue",
        "vitepress",
        "force-graph",
        "dompurify",
        "markdown-it",
        "fast-glob",
        /^node:/,
      ],
    },
  },
});
