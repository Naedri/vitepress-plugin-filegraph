import fg from "fast-glob";
import fs from "node:fs";
import path from "node:path";

export interface GraphNode {
  id: string;
  label: string;
  group: string;
}

export interface GraphLink {
  source: string;
  target: string;
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

export interface GenerateGraphOptions {
  /** Dossier contenant les fichiers Markdown. Default: "docs" */
  docsDir?: string;
  /** Chemin de sortie du fichier JSON. Default: "<docsDir>/public/graph.json" */
  outputPath?: string;
  /** Patterns glob supplémentaires à ignorer */
  ignore?: string[];
}

const DEFAULT_IGNORE = [
  "_generated/**",
  "_guidelines/**",
  "_templates/**",
  ".obsidian/**",
  "graph.md",
  "index.md",
];

export async function generateGraph(options: GenerateGraphOptions = {}): Promise<GraphData> {
  const docsDir = options.docsDir ?? "docs";
  const outputPath = options.outputPath ?? path.join(docsDir, "public/graph.json");
  const ignore = [...DEFAULT_IGNORE, ...(options.ignore ?? [])];

  const files = await fg(["**/*.md"], { cwd: docsDir, ignore });

  const nodes: GraphNode[] = [];
  const links: GraphLink[] = [];
  const pageSet = new Set<string>();

  // 1. Index the pages
  for (const file of files) {
    const id = file.replace(/\.md$/, "");
    pageSet.add(id);
    nodes.push({
      id,
      label: path.basename(id),
      group: id.split("/")[0],
    });
  }

  // 2. Analyze standard Markdown links
  for (const file of files) {
    const source = file.replace(/\.md$/, "");
    const content = fs.readFileSync(path.join(docsDir, file), "utf8");

    const matches = [...content.matchAll(/\[.*?\]\((.*?)\)/g)];

    for (const m of matches) {
      let target = m[1];

      if (target.startsWith("http") || target.startsWith("//")) {
        continue;
      }

      target = target.replace(/^\//, "");
      target = target.replace(/\.md$/, "");

      if (!pageSet.has(target)) continue;

      links.push({ source, target });
    }
  }

  const graph: GraphData = { nodes, links };

  // Ensure output directory exists
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(graph, null, 2));

  return graph;
}
