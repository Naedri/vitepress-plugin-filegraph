import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import { FileGraph } from "../../../src/components";

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component("FileGraph", FileGraph);
  },
} satisfies Theme;
