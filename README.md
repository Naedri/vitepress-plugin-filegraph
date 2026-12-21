# vitepress-plugin-filegraph

Génère un graphe depuis les fichiers Markdown d’un site VitePress et l’affiche avec un conteneur `:::graph`.

## Installation

```sh
pnpm add vitepress-plugin-filegraph
```

## Génération du graphe

Utilisez `generateGraph` depuis le point d’entrée Node du plugin. Par défaut, les Markdown sont lus dans `docs` et le JSON est écrit dans `docs/public/graph.json`.

```ts
import { generateGraph } from "vitepress-plugin-filegraph/build";

await generateGraph({
  docsDir: "./docs",
  outputPath: "./docs/public/graph.json",
});
```

Le fichier produit contient les nœuds `id`, `label` et `group`, ainsi que les liens `source` et `target`. Les dossiers `_generated`, `_guidelines`, `_templates` et `.obsidian`, ainsi que `index.md` et `graph.md`, sont exclus par défaut. Des patterns supplémentaires peuvent être passés avec `ignore`.

## Configuration VitePress

Enregistrez le plugin Markdown dans `.vitepress/config.ts` :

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

L’option `graphPath` change le chemin JSON utilisé par défaut par les conteneurs :

```ts
fileGraphPlugin(md, { graphPath: "/custom-graph.json" });
```

Enregistrez ensuite le composant dans `.vitepress/theme/index.ts` et chargez ses styles :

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

## Utilisation

Placez le JSON généré dans le dossier `public` du site, puis ajoutez le conteneur à une page Markdown :

```md
:::graph
src: /graph.json
height: 500
fullscreen: true
:::
```

| Propriété    | Type    | Défaut        | Description                               |
| ------------ | ------- | ------------- | ----------------------------------------- |
| `src`        | string  | `/graph.json` | Chemin public du fichier JSON généré      |
| `height`     | number  | `500`         | Hauteur du graphe dans la page, en pixels |
| `fullscreen` | boolean | `true`        | Affiche ou non le bouton plein écran      |

Le composant résout `src` et la navigation des nœuds avec la base VitePress. Il peut aussi recevoir directement des données via sa propriété `data` lorsqu’il est utilisé hors du conteneur Markdown.

## Démo et validation

La démo regenère son graphe depuis ses pages Markdown à chaque démarrage ou build :

```sh
pnpm demo
```

Pour vérifier le projet :

```sh
pnpm test
pnpm lint
pnpm format:check
pnpm build:lib
pnpm build
```

`pnpm build` construit la démo VitePress puis vérifie les types TypeScript.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for setup instructions, the development workflow, and how to submit a pull request.
