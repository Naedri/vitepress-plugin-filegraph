// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import ForceGraph from "force-graph";
import { ref } from "vue";
import { useData, withBase } from "vitepress";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FileGraph } from "@/components";
import type { GraphData } from "@/build";

vi.mock("force-graph", () => ({ default: vi.fn() }));
vi.mock("vitepress", () => ({
  useData: vi.fn(),
  withBase: vi.fn((path: string) => `/base${path}`),
}));

const graphStub = {
  graphData: vi.fn().mockReturnThis(),
  width: vi.fn().mockReturnThis(),
  height: vi.fn().mockReturnThis(),
  nodeId: vi.fn().mockReturnThis(),
  nodeLabel: vi.fn().mockReturnThis(),
  nodeAutoColorBy: vi.fn().mockReturnThis(),
  nodeColor: vi.fn().mockReturnThis(),
  linkColor: vi.fn().mockReturnThis(),
  linkDirectionalParticles: vi.fn().mockReturnThis(),
  cooldownTicks: vi.fn().mockReturnThis(),
  onNodeClick: vi.fn().mockReturnThis(),
  onEngineStop: vi.fn().mockReturnThis(),
  zoomToFit: vi.fn().mockReturnThis(),
  _destructor: vi.fn(),
};

const data: GraphData = {
  nodes: [{ id: "guide", label: "Guide", group: "guide" }],
  links: [],
};
const fetchMock = vi.fn();
const isDark = ref(false);
let wrapper: VueWrapper | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  isDark.value = false;
  vi.mocked(useData).mockReturnValue({ isDark } as unknown as ReturnType<typeof useData>);
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.mocked(ForceGraph).mockImplementation(
    () => graphStub as unknown as InstanceType<typeof ForceGraph>,
  );
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  vi.unstubAllGlobals();
});

describe("FileGraph", () => {
  it("uses supplied data without fetching", async () => {
    wrapper = mount(FileGraph, {
      props: { data, height: 650, fullscreen: false },
    });
    await flushPromises();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(ForceGraph).toHaveBeenCalledOnce();
    expect(graphStub.graphData).toHaveBeenCalledWith(data);
    expect(graphStub.height).toHaveBeenCalledWith(650);
    expect(wrapper.find(".fullscreen-btn").exists()).toBe(false);
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
  });

  it("updates graph colors when the VitePress theme changes", async () => {
    wrapper = mount(FileGraph, { props: { data } });
    await flushPromises();

    const lightNodeColor = graphStub.nodeColor.mock.calls[0][0] as (
      node: (typeof data.nodes)[number],
    ) => string;
    const lightColor = lightNodeColor(data.nodes[0]);

    isDark.value = true;
    await flushPromises();

    const darkNodeColor = graphStub.nodeColor.mock.calls.at(-1)?.[0] as (
      node: (typeof data.nodes)[number],
    ) => string;
    expect(darkNodeColor(data.nodes[0])).not.toBe(lightColor);
    expect(graphStub.linkColor).toHaveBeenLastCalledWith("#8b949e");
  });

  it("uses a custom link color in both themes", async () => {
    wrapper = mount(FileGraph, { props: { data, lineColor: "#123456" } });
    await flushPromises();

    expect(graphStub.linkColor).toHaveBeenLastCalledWith("#123456");
    isDark.value = true;
    await flushPromises();
    expect(graphStub.linkColor).toHaveBeenLastCalledWith("#123456");
  });

  it("uses theme-specific link color overrides", async () => {
    wrapper = mount(FileGraph, {
      props: { data, lineColor: "#111111", lightLineColor: "#222222", darkLineColor: "#333333" },
    });
    await flushPromises();

    expect(graphStub.linkColor).toHaveBeenLastCalledWith("#222222");
    isDark.value = true;
    await flushPromises();
    expect(graphStub.linkColor).toHaveBeenLastCalledWith("#333333");
  });

  it("loads a JSON source with the VitePress base", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: vi.fn().mockResolvedValue(data) });
    wrapper = mount(FileGraph, { props: { src: "/custom.json" } });
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith("/base/custom.json");
    expect(graphStub.graphData).toHaveBeenCalledWith(data);
  });

  it("shows icon buttons with accessible names by default", async () => {
    wrapper = mount(FileGraph, { props: { data } });
    await flushPromises();

    const fullscreen = wrapper.find(".fullscreen-btn");
    const download = wrapper.find(".download-btn");
    expect(fullscreen.find("svg").exists()).toBe(true);
    expect(fullscreen.attributes("aria-label")).toBe("Enter fullscreen");
    expect(download.find("svg").exists()).toBe(true);
    expect(download.attributes("aria-label")).toBe("Download graph JSON");
  });

  it("supports custom text and HTML button labels", async () => {
    wrapper = mount(FileGraph, {
      props: {
        data,
        fullscreenLabel: encodeURIComponent("<strong>Full</strong> screen"),
        downloadLabel: encodeURIComponent("Download JSON"),
      },
    });
    await flushPromises();

    expect(wrapper.find(".fullscreen-btn strong").text()).toBe("Full");
    expect(wrapper.find(".fullscreen-btn svg").exists()).toBe(false);
    expect(wrapper.find(".download-btn").text()).toBe("Download JSON");
    expect(wrapper.find(".download-btn svg").exists()).toBe(false);
  });

  it("hides buttons when their labels are empty", async () => {
    wrapper = mount(FileGraph, {
      props: { data, fullscreenLabel: "", downloadLabel: "" },
    });
    await flushPromises();

    expect(wrapper.find(".fullscreen-btn").exists()).toBe(false);
    expect(wrapper.find(".download-btn").exists()).toBe(false);
  });

  it("downloads the graph source", async () => {
    wrapper = mount(FileGraph, { props: { data, src: "/custom.json" } });
    await flushPromises();
    const appendChild = vi.spyOn(document.body, "appendChild");
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    await wrapper.find(".download-btn").trigger("click");

    const anchor = appendChild.mock.calls[0][0] as HTMLAnchorElement;
    expect(click).toHaveBeenCalledOnce();
    expect(anchor.getAttribute("href")).toBe("/base/custom.json");
    expect(anchor.download).toBe("custom.json");
    expect(document.querySelector("a")).toBeNull();
    appendChild.mockRestore();
    click.mockRestore();
  });

  it("resolves node navigation with the VitePress base", async () => {
    wrapper = mount(FileGraph, { props: { data } });
    await flushPromises();

    const location = { href: "" };
    vi.stubGlobal("location", location);
    const onNodeClick = graphStub.onNodeClick.mock.calls[0][0];
    onNodeClick({ id: "guide/advanced" });

    expect(location.href).toBe("/base/guide/advanced");
    expect(withBase).toHaveBeenCalledWith("/guide/advanced");
  });

  it("shows loading and error states", async () => {
    let resolveFetch!: (response: { ok: boolean; status: number }) => void;
    fetchMock.mockReturnValue(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );
    wrapper = mount(FileGraph);

    expect(wrapper.find('[role="status"]').exists()).toBe(true);
    resolveFetch({ ok: false, status: 503 });
    await flushPromises();

    expect(wrapper.find('[role="alert"]').text()).toContain("Failed to fetch: 503");
    expect(ForceGraph).not.toHaveBeenCalled();
  });

  it("destroys the graph when initialization fails", async () => {
    graphStub.graphData.mockImplementationOnce(() => {
      throw new Error("Initialization failed");
    });
    wrapper = mount(FileGraph, { props: { data } });
    await flushPromises();

    expect(wrapper.find('[role="alert"]').text()).toContain("Initialization failed");
    expect(graphStub._destructor).toHaveBeenCalledOnce();
  });

  it("toggles fullscreen and handles resize", async () => {
    wrapper = mount(FileGraph, { props: { data } });
    await flushPromises();
    const button = wrapper.find(".fullscreen-btn");
    const graphElement = wrapper.find(".graph-container").element as HTMLElement;
    Object.defineProperty(graphElement, "clientWidth", { configurable: true, value: 1024 });
    Object.defineProperty(graphElement, "clientHeight", { configurable: true, value: 768 });

    await button.trigger("click");
    expect(wrapper.find(".graph-wrapper").classes()).toContain("is-fullscreen");
    expect(graphStub.width).toHaveBeenLastCalledWith(1024);
    expect(graphStub.height).toHaveBeenLastCalledWith(768);

    await button.trigger("click");
    window.dispatchEvent(new Event("resize"));
    expect(graphStub.zoomToFit).toHaveBeenCalled();
  });

  it("destroys the graph and removes its listener on unmount", async () => {
    wrapper = mount(FileGraph, { props: { data } });
    await flushPromises();
    const removeListener = vi.spyOn(window, "removeEventListener");

    wrapper.unmount();
    wrapper = undefined;

    expect(graphStub._destructor).toHaveBeenCalledOnce();
    expect(removeListener).toHaveBeenCalledWith("resize", expect.any(Function));
    removeListener.mockRestore();
  });

  it("does not initialize after unmounting during a fetch", async () => {
    let resolveFetch!: (response: { ok: boolean; json: () => Promise<GraphData> }) => void;
    fetchMock.mockReturnValue(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );
    wrapper = mount(FileGraph);
    wrapper.unmount();
    wrapper = undefined;

    resolveFetch({ ok: true, json: async () => data });
    await flushPromises();

    expect(ForceGraph).not.toHaveBeenCalled();
  });
});
