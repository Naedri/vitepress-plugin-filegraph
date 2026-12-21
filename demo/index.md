# FileGraph demo

The graphs below are generated from the Markdown pages in this demo:

- [API](./api)
- [Getting started](./guide/getting-started)
- [Advanced](./guide/advanced)

with the following tree files:

```txt
./demo
├── .vitepress
├── api.md
├── guide
│   ├── advanced.md
│   └── getting-started.md
├── index.md
└── public
    └── graph.json
```

## With default values

```md
:::graph
src: /graph.json
:::
```

:::graph
src: /graph.json
:::

## With specific height

```md
:::graph
src: /graph.json
height: 300
:::
```

:::graph
src: /graph.json
height: 300
:::

## With text button content

```md
:::graph
src: /graph.json
fullscreenLabel: "Full screen"
downloadLabel: "Download JSON"
:::
```

:::graph
src: /graph.json
fullscreenLabel: "Full screen"
downloadLabel: "Download JSON"
:::

## With per-theme link colors

Use the appearance switch in the navigation to see the links between nodes change colors. Set `lineColor` without a theme block to use one color in both themes.

```md
:::graph
src: /graph.json
light:
lineColor: "#1565c0"
dark:
lineColor: "#4fc3f7"
:::
```

:::graph
src: /graph.json
light:
lineColor: "#1565c0"
dark:
lineColor: "#4fc3f7"
:::

## With custom node colors

Override the default node palettes with `nodeColors` inside the `light:` and `dark:` blocks. Each array supplies colors to node groups in order.

```md
:::graph
src: /graph.json
light:
nodeColors: ["#e31a1c", "#9a4d00"]
dark:
nodeColors: ["#f94144", "#f9c74f"]
:::
```

:::graph
src: /graph.json
light:
nodeColors: ["#e31a1c", "#9a4d00"]
dark:
nodeColors: ["#f94144", "#f9c74f"]
:::
