import MarkdownIt from "markdown-it";
import { describe, expect, it } from "vitest";
import { fileGraphPlugin } from "@/markdown";

const md = (graphPath?: string) => {
  const instance = new MarkdownIt();
  fileGraphPlugin(instance, { graphPath });
  return instance;
};

describe("fileGraphPlugin", () => {
  it("renders a FileGraph with the default properties", () => {
    expect(md().render(":::graph\n:::\n")).toContain(
      '<FileGraph src="/graph.json" :height="500" :fullscreen="true" />',
    );
  });

  it("renders the configured properties", () => {
    const html = md().render(":::graph\nsrc: /custom.json\nheight: 650\nfullscreen: false\n:::\n");

    expect(html).toContain('src="/custom.json"');
    expect(html).toContain(':height="650"');
    expect(html).toContain(':fullscreen="false"');
  });

  it("passes line colors and per-theme overrides", () => {
    const html = md().render(
      ':::graph\nlineColor: "#111111"\nlight:\nlineColor: "#222222"\ndark:\n  lineColor: "#333333"\n:::\n',
    );

    expect(html).toContain('line-color="#111111"');
    expect(html).toContain('light-line-color="#222222"');
    expect(html).toContain('dark-line-color="#333333"');
  });

  it("passes custom button labels", () => {
    const html = md().render(
      ':::graph\nfullscreenLabel: "<strong>Full</strong>"\ndownloadLabel: "Download JSON"\n:::\n',
    );

    expect(html).toContain(`fullscreen-label="${encodeURIComponent("<strong>Full</strong>")}"`);
    expect(html).toContain(`download-label="${encodeURIComponent("Download JSON")}"`);
  });

  it("allows empty labels to hide buttons", () => {
    const html = md().render(':::graph\nfullscreenLabel: ""\ndownloadLabel: ""\n:::\n');

    expect(html).toContain('fullscreen-label=""');
    expect(html).toContain('download-label=""');
  });

  it("uses graphPath as the default source", () => {
    expect(md("/default.json").render(":::graph\n:::\n")).toContain('src="/default.json"');
  });

  it("escapes source attributes", () => {
    const html = md().render(':::graph\nsrc: /graphs/"final" & <index>.json\n:::\n');

    expect(html).toContain('src="/graphs/&quot;final&quot; &amp; &lt;index&gt;.json"');
    expect(html).not.toContain("<index>");
  });

  it.each(["0", "-1", "abc", "Infinity"])("rejects invalid height %s", (height) => {
    expect(() => md().render(`:::graph\nheight: ${height}\n:::\n`)).toThrow(
      /height must be a positive number/,
    );
  });

  it("rejects an invalid fullscreen value", () => {
    expect(() => md().render(":::graph\nfullscreen: yes\n:::\n")).toThrow(
      /fullscreen must be true or false/,
    );
  });

  it("rejects an unclosed block", () => {
    expect(() => md().render(":::graph\nsrc: /graph.json\n")).toThrow(/missing closing/);
  });

  it("rejects unknown and malformed properties", () => {
    expect(() => md().render(":::graph\nunknown: value\n:::\n")).toThrow(/unknown property/);
    expect(() => md().render(":::graph\nnot a property\n:::\n")).toThrow(/invalid property/);
  });
});
