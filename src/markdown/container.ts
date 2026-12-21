import type MarkdownIt from "markdown-it";
import type StateBlock from "markdown-it/lib/rules_block/state_block.mjs";

export interface FileGraphPluginOptions {
  /** Chemin vers le fichier JSON du graphe, relatif à la base du site. Default: "/graph.json" */
  graphPath?: string;
}

// markdown-it plugin: :::graph ... ::: block -> <FileGraph />
export function fileGraphPlugin(md: MarkdownIt, options: FileGraphPluginOptions = {}): void {
  const graphPath = options.graphPath ?? "/graph.json";

  md.block.ruler.before("fence", "graph_container", (state: StateBlock, startLine: number) => {
    const start = state.bMarks[startLine] + state.tShift[startLine];
    if (!state.src.slice(start).startsWith(":::graph")) return false;

    let endLine = startLine + 1;
    while (endLine < state.lineMax && !state.src.slice(state.bMarks[endLine]).startsWith(":::")) {
      endLine++;
    }
    if (endLine >= state.lineMax) {
      throw new Error(":::graph block not closed (missing closing :::)");
    }

    const token = state.push("html_block", "", 0);
    token.content = `<FileGraph graph-path="${graphPath}" />\n`;
    state.line = endLine + 1;
    return true;
  });
}
