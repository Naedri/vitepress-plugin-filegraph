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

## With default button content

```md
:::graph
src: /graph.json
height: 500
fullscreen: true
:::
```

:::graph
src: /graph.json
height: 500
fullscreen: true
:::

## With text button content

```md
:::graph
src: /graph.json
height: 500
fullscreen: true
fullscreenLabel: "Full screen"
downloadLabel: "Download JSON"
:::
```

:::graph
src: /graph.json
height: 500
fullscreen: true
fullscreenLabel: "Full screen"
downloadLabel: "Download JSON"
:::

## With per-theme link colors

Use the appearance switch in the navigation to see the links between nodes change colors. Set `lineColor` without a theme block to use one color in both themes.

```md
:::graph
src: /graph.json
height: 500
fullscreen: true
light:
lineColor: "#1565c0"
dark:
lineColor: "#4fc3f7"
:::
```

:::graph
src: /graph.json
height: 500
fullscreen: true
light:
lineColor: "#1565c0"
dark:
lineColor: "#4fc3f7"
:::
