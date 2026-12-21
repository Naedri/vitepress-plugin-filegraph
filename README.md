# vitepress-plugin-filegraph

Generates a graph from the Markdown files of a VitePress site and displays it with a `:::graph` container.

## Installation

```sh
pnpm add vitepress-plugin-filegraph
```

## Generating the graph

Use `generateGraph` from the plugin's Node entry point. By default, Markdown files are read from `docs` and the JSON is written to `docs/public/graph.json`.

```ts
import { generateGraph } from "vitepress-plugin-filegraph/build";

await generateGraph({
  docsDir: "./docs",
  outputPath: "./docs/public/graph.json",
});
```

The generated file contains `id`, `label`, and `group` nodes, as well as `source` and `target` links. The `_generated`, `_guidelines`, `_templates`, and `.obsidian` directories, as well as `index.md` and `graph.md`, are excluded by default. Additional patterns can be passed with `ignore`.

## VitePress configuration

Register the Markdown plugin in `.vitepress/config.ts`:

```ts
import { defineConfig } from "vitepress";
import { fileGraphPlugin } from "vitepress-plugin-filegraph/markdown";

export default defineConfig({
  markdown: {
    config(md) {
      fileGraphPlugin(md);
    },
  },
});
```

The `graphPath` option changes the default JSON path used by containers:

```ts
fileGraphPlugin(md, { graphPath: "/custom-graph.json" });
```

Then register the component in `.vitepress/theme/index.ts` and load its styles:

```ts
import DefaultTheme from "vitepress/theme";
import { FileGraph } from "vitepress-plugin-filegraph/client";
import "vitepress-plugin-filegraph/style.css";

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component("FileGraph", FileGraph);
  },
};
```

## Usage

Place the generated JSON in the site's `public` directory, then add the container to a Markdown page:

```md
:::graph
src: /graph.json
height: 500
fullscreen: true
fullscreenLabel: "Full screen"
downloadLabel: "Download JSON"
lineColor: "#999999"
light:
lineColor: "#1565c0"
dark:
lineColor: "#4fc3f7"
:::
```

| Property          | Type    | Default          | Description                                                                |
| ----------------- | ------- | ---------------- | -------------------------------------------------------------------------- |
| `src`             | string  | `/graph.json`    | Public path to the generated JSON file                                     |
| `height`          | number  | `500`            | Height of the graph in the page, in pixels                                 |
| `fullscreen`      | boolean | `true`           | Whether to display the full-screen button                                  |
| `lineColor`       | string  | theme-aware gray | Color of the links between nodes                                           |
| `fullscreenLabel` | string  | fullscreen icon  | Full-screen button content as plain text or HTML; an empty string hides it |
| `downloadLabel`   | string  | download icon    | Download button content as plain text or HTML; an empty string hides it    |

Use `light:` and `dark:` blocks with `lineColor` to override the link color for each theme. A theme-specific value takes precedence over `lineColor`; otherwise, the default theme colors are used.

The download button saves the file referenced by `src`. The component resolves `src` and node navigation with the VitePress base. It can also receive data directly through its `data` prop when used outside the Markdown container.

## Demo and validation

The demo regenerates its graph from its Markdown pages on every startup or build:

```sh
pnpm demo
```

To verify the project:

```sh
pnpm test
pnpm lint
pnpm format:check
pnpm build:lib
pnpm build
```

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for setup instructions, the development workflow, and how to submit a pull request.
