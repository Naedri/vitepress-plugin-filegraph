import type MarkdownIt from "markdown-it";
import type StateBlock from "markdown-it/lib/rules_block/state_block.mjs";

export interface FileGraphPluginOptions {
  /** Default value for src. Default: "/graph.json" */
  graphPath?: string;
}

function escapeAttribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function clean(raw: string): string {
  const value = raw.trim();
  const quote = value[0];
  if (quote === '"' || quote === "'") {
    if (value.at(-1) !== quote) throw new Error(`:::graph unterminated quoted value: ${value}`);
    return value.slice(1, -1);
  }
  return value;
}

function renderGraph(lines: string[], defaultSrc: string): string {
  const props: Record<string, string> = {};

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const match = line.match(/^(\w+)\s*:\s*(.*)$/);
    if (!match) throw new Error(`:::graph invalid property: ${line}`);

    const [, key, rawValue] = match;
    if (!["src", "height", "fullscreen", "fullscreenLabel", "downloadLabel"].includes(key)) {
      throw new Error(`:::graph unknown property: ${key}`);
    }
    if (key in props) throw new Error(`:::graph duplicate property: ${key}`);

    const value = clean(rawValue);
    if (!value && !["fullscreenLabel", "downloadLabel"].includes(key)) {
      throw new Error(`:::graph property ${key} requires a value`);
    }
    props[key] = value;
  }

  const src = props.src ?? defaultSrc;
  const height = Number(props.height ?? 500);
  const fullscreen = props.fullscreen ?? "true";

  if (!src) throw new Error(":::graph property src requires a value");
  if (!Number.isFinite(height) || height <= 0) {
    throw new Error(":::graph property height must be a positive number");
  }
  if (fullscreen !== "true" && fullscreen !== "false") {
    throw new Error(":::graph property fullscreen must be true or false");
  }

  const fullscreenLabel =
    props.fullscreenLabel !== undefined
      ? ` fullscreen-label="${encodeURIComponent(props.fullscreenLabel)}"`
      : "";
  const downloadLabel =
    props.downloadLabel !== undefined
      ? ` download-label="${encodeURIComponent(props.downloadLabel)}"`
      : "";

  return `<FileGraph src="${escapeAttribute(src)}" :height="${height}" :fullscreen="${fullscreen}"${fullscreenLabel}${downloadLabel} />`;
}

// markdown-it plugin: :::graph ... ::: block -> <FileGraph />
export function fileGraphPlugin(md: MarkdownIt, options: FileGraphPluginOptions = {}): void {
  const defaultSrc = options.graphPath ?? "/graph.json";

  md.block.ruler.before("fence", "graph_container", (state: StateBlock, startLine: number) => {
    const line = (index: number) =>
      state.src.slice(state.bMarks[index] + state.tShift[index], state.eMarks[index]);

    if (line(startLine).trim() !== ":::graph") return false;

    let endLine = startLine + 1;
    while (endLine < state.lineMax && line(endLine).trim() !== ":::") endLine++;
    if (endLine >= state.lineMax) {
      throw new Error(":::graph block not closed (missing closing :::)");
    }

    const content = state.getLines(startLine + 1, endLine, state.blkIndent, true).split("\n");
    const token = state.push("html_block", "", 0);
    token.content = `${renderGraph(content, defaultSrc)}\n`;
    state.line = endLine + 1;
    return true;
  });
}
