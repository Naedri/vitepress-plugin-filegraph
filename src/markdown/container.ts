import type MarkdownIt from "markdown-it";
import type StateBlock from "markdown-it/lib/rules_block/state_block.mjs";

const themePropertyKeys = new Set(["lineColor", "lineColors", "nodeColors"]);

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

function parseColorArray(raw: string, key: string): string[] {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error(`:::graph property ${key} must be a non-empty JSON array of color strings`);
  }
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.some((color) => typeof color !== "string" || !color.trim())
  ) {
    throw new Error(`:::graph property ${key} must be a non-empty JSON array of color strings`);
  }
  return value;
}

function colorArrayAttribute(raw: string | undefined, key: string, attribute: string): string {
  if (raw === undefined) return "";
  return ` :${attribute}="${escapeAttribute(JSON.stringify(parseColorArray(raw, key)))}"`;
}

function renderGraph(lines: string[], defaultSrc: string): string {
  const props: Record<string, string> = {};
  const themeProps: Record<"light" | "dark", Record<string, string>> = {
    light: {},
    dark: {},
  };
  const seenThemes = new Set<"light" | "dark">();
  let currentTheme: "light" | "dark" | undefined;
  let themeIndent = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const themeMatch = line.match(/^(light|dark):\s*$/);
    if (themeMatch) {
      const theme = themeMatch[1] as "light" | "dark";
      if (seenThemes.has(theme)) throw new Error(`:::graph duplicate property: ${theme}`);
      seenThemes.add(theme);
      currentTheme = theme;
      themeIndent = rawLine.length - rawLine.trimStart().length;
      continue;
    }

    const match = rawLine.match(/^(\s*)(\w+)\s*:\s*(.*)$/);
    if (!match) throw new Error(`:::graph invalid property: ${line}`);

    const [, indentation, key, rawValue] = match;
    const indent = indentation.length;
    if (
      currentTheme &&
      (indent > themeIndent || (indent === themeIndent && themePropertyKeys.has(key)))
    ) {
      if (!themePropertyKeys.has(key)) {
        throw new Error(`:::graph unknown property: ${currentTheme}.${key}`);
      }
      const property = key === "lineColors" ? "lineColor" : key;
      if (property in themeProps[currentTheme]) {
        throw new Error(`:::graph duplicate property: ${currentTheme}.${property}`);
      }
      const value = clean(rawValue);
      if (!value) throw new Error(`:::graph property ${currentTheme}.${property} requires a value`);
      themeProps[currentTheme][property] = value;
      continue;
    }

    currentTheme = undefined;
    if (!["src", "height", "lineColor", "fullscreenLabel", "downloadLabel"].includes(key)) {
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
  if (!src) throw new Error(":::graph property src requires a value");
  if (!Number.isFinite(height) || height <= 0) {
    throw new Error(":::graph property height must be a positive number");
  }

  const lineColor =
    props.lineColor !== undefined ? ` line-color="${escapeAttribute(props.lineColor)}"` : "";
  const lightLineColor =
    themeProps.light.lineColor !== undefined
      ? ` light-line-color="${escapeAttribute(themeProps.light.lineColor)}"`
      : "";
  const darkLineColor =
    themeProps.dark.lineColor !== undefined
      ? ` dark-line-color="${escapeAttribute(themeProps.dark.lineColor)}"`
      : "";
  const lightNodeColors = colorArrayAttribute(
    themeProps.light.nodeColors,
    "light.nodeColors",
    "light-node-colors",
  );
  const darkNodeColors = colorArrayAttribute(
    themeProps.dark.nodeColors,
    "dark.nodeColors",
    "dark-node-colors",
  );
  const fullscreenLabel =
    props.fullscreenLabel !== undefined
      ? ` fullscreen-label="${encodeURIComponent(props.fullscreenLabel)}"`
      : "";
  const downloadLabel =
    props.downloadLabel !== undefined
      ? ` download-label="${encodeURIComponent(props.downloadLabel)}"`
      : "";

  return `<FileGraph src="${escapeAttribute(src)}" :height="${height}"${lineColor}${lightLineColor}${darkLineColor}${lightNodeColors}${darkNodeColors}${fullscreenLabel}${downloadLabel} />`;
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
