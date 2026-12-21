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

function resolveInternalLink(target: string, source: string): string | undefined {
  let destination = target.trim();

  if (destination.startsWith("<")) {
    const end = destination.indexOf(">");
    if (end === -1) return undefined;
    destination = destination.slice(1, end);
  } else {
    destination = destination.split(/\s+/, 1)[0];
  }

  destination = destination.split(/[?#]/, 1)[0];
  if (!destination || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(destination)) {
    return undefined;
  }

  const rootRelative = destination.startsWith("/");
  const id = destination.replace(/^\//, "").replace(/\.md$/, "");
  return rootRelative ? id : path.posix.normalize(path.posix.join(path.posix.dirname(source), id));
}

export async function generateGraph(options: GenerateGraphOptions = {}): Promise<GraphData> {
  const docsDir = options.docsDir ?? "docs";
  const outputPath = options.outputPath ?? path.join(docsDir, "public/graph.json");
  const ignore = [...DEFAULT_IGNORE, ...(options.ignore ?? [])];

  const files = (await fg(["**/*.md"], { cwd: docsDir, ignore })).sort();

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
      const target = resolveInternalLink(m[1], source);
      if (!target || !pageSet.has(target)) continue;

      links.push({ source, target });
    }
  }

  const graph: GraphData = { nodes, links };

  // Ensure output directory exists
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(graph, null, 2));

  return graph;
}
