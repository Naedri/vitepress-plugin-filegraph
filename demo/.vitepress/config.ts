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
    themeConfig: {
      socialLinks: [
        {
          icon: "github",
          link: "https://github.com/Naedri/vitepress-plugin-filegraph",
        },
      ],
      footer: {
        copyright: "License MIT",
      },
    },
    markdown: {
      config(md) {
        fileGraphPlugin(md as unknown as Parameters<typeof fileGraphPlugin>[0]);
      },
    },
  });
};
