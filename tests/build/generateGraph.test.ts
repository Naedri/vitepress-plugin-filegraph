import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { generateGraph } from "@/build";

const fixturesDir = fileURLToPath(new URL("../fixtures/docs", import.meta.url));

const expectedGraph = {
  nodes: [
    { id: "api", label: "api", group: "api" },
    { id: "guide/advanced", label: "advanced", group: "guide" },
    { id: "guide/getting-started", label: "getting-started", group: "guide" },
  ],
  links: [
    { source: "api", target: "guide/advanced" },
    { source: "guide/advanced", target: "guide/getting-started" },
    { source: "guide/advanced", target: "api" },
    { source: "guide/getting-started", target: "guide/advanced" },
  ],
};

describe("generateGraph", () => {
  it("generates a deterministic graph and writes it to the output path", async () => {
    const outputDir = mkdtempSync(join(tmpdir(), "filegraph-"));
    const outputPath = join(outputDir, "public", "graph.json");

    try {
      const graph = await generateGraph({ docsDir: fixturesDir, outputPath });

      expect(graph).toEqual(expectedGraph);
      const firstOutput = readFileSync(outputPath, "utf8");
      expect(JSON.parse(firstOutput)).toEqual(expectedGraph);

      await generateGraph({ docsDir: fixturesDir, outputPath });
      expect(readFileSync(outputPath, "utf8")).toBe(firstOutput);
    } finally {
      rmSync(outputDir, { recursive: true, force: true });
    }
  });
});
