import { resolve } from "node:path";
import { defineConfig } from "vitepress";
import { generateGraph } from "../../src/build";
import { fileGraphPlugin } from "../../src/markdown";

export default async () => {
  const docsDir = resolve(import.meta.dirname, "..");

  await generateGraph({
    docsDir,
    outputPath: resolve(docsDir, "public/graph.json"),
    ignore: [".vitepress/**"],
  });

  return defineConfig({
    base: process.env.BASE_PATH ?? "/",
    vite: {
      resolve: {
        alias: {
          "@": resolve(import.meta.dirname, "../../src"),
        },
      },
    },
    markdown: {
      config(md) {
        fileGraphPlugin(md);
      },
    },
  });
};
