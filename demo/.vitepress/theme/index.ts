import DefaultTheme from "vitepress/theme";
import { FileGraph } from "../../../src/components";

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component("FileGraph", FileGraph);
  },
};
