// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import ForceGraph from "force-graph";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FileGraph } from "@/components";
import type { GraphData } from "@/build";

vi.mock("force-graph", () => ({ default: vi.fn() }));
vi.mock("vitepress", () => ({ withBase: (path: string) => `/base${path}` }));

const graphStub = {
  graphData: vi.fn().mockReturnThis(),
  width: vi.fn().mockReturnThis(),
  height: vi.fn().mockReturnThis(),
  nodeId: vi.fn().mockReturnThis(),
  nodeLabel: vi.fn().mockReturnThis(),
  nodeAutoColorBy: vi.fn().mockReturnThis(),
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
let wrapper: VueWrapper | undefined;

beforeEach(() => {
  vi.clearAllMocks();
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

  it("loads a JSON source with the VitePress base", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: vi.fn().mockResolvedValue(data) });
    wrapper = mount(FileGraph, { props: { src: "/custom.json" } });
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith("/base/custom.json");
    expect(graphStub.graphData).toHaveBeenCalledWith(data);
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

    await button.trigger("click");
    expect(wrapper.find(".graph-wrapper").classes()).toContain("is-fullscreen");
    expect(graphStub.width).toHaveBeenLastCalledWith(window.innerWidth);
    expect(graphStub.height).toHaveBeenLastCalledWith(window.innerHeight);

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
