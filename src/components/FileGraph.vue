<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useData, withBase } from "vitepress";
import type ForceGraph from "force-graph";
import type { NodeObject } from "force-graph";
import type { GraphData } from "@/build";
import { DownloadIcon, FullscreenIcon } from "@/components/icons";

const props = withDefaults(
  defineProps<{
    data?: GraphData;
    src?: string;
    height?: number;
    fullscreen?: boolean;
    lineColor?: string;
    lightLineColor?: string;
    darkLineColor?: string;
    // Percent-encoded button content; undefined = default icon, empty string hides the button
    fullscreenLabel?: string;
    downloadLabel?: string;
  }>(),
  {
    src: "/graph.json",
    height: 500,
    fullscreen: true,
  },
);

type GraphInstance = InstanceType<typeof ForceGraph>;

const container = ref<HTMLElement | null>(null);
const isFullscreen = ref(false);
const isLoading = ref(true);
const errorMessage = ref<string | null>(null);
let graphInstance: GraphInstance | undefined;
let disposed = false;
const zoomDuration = 400;
const lightNodeColors = ["#1f78b4", "#33a02c", "#e31a1c", "#ff7f00", "#6a3d9a", "#b15928"];
const darkNodeColors = ["#8ecae6", "#90be6d", "#f94144", "#f9c74f", "#c77dff", "#f9844a"];
const lightLinkColor = "#999999";
const darkLinkColor = "#8b949e";
const { isDark } = useData();
let groups: string[] = [];

const nodeColor = (node: NodeObject) => {
  const group = (node as NodeObject & { group?: string }).group ?? String(node.id ?? "");
  const index = Math.max(0, groups.indexOf(group));
  const colors = isDark.value ? darkNodeColors : lightNodeColors;
  return colors[index % colors.length];
};

const resolvedLinkColor = computed(() => {
  const themeColor = isDark.value ? props.darkLineColor : props.lightLineColor;
  return themeColor || props.lineColor || (isDark.value ? darkLinkColor : lightLinkColor);
});

const applyTheme = () => {
  graphInstance?.nodeColor(nodeColor).linkColor(resolvedLinkColor.value);
};

const fullscreenLabel = computed(() =>
  props.fullscreenLabel ? decodeURIComponent(props.fullscreenLabel) : "",
);
const downloadLabel = computed(() =>
  props.downloadLabel ? decodeURIComponent(props.downloadLabel) : "",
);
const showFullscreenButton = computed(() => props.fullscreen && props.fullscreenLabel !== "");
const showDownloadButton = computed(() => props.downloadLabel !== "");
const useFullscreenIcon = computed(() => props.fullscreenLabel === undefined);
const useDownloadIcon = computed(() => props.downloadLabel === undefined);

const getDimensions = () => {
  if (isFullscreen.value) {
    return {
      width: container.value?.clientWidth || window.innerWidth,
      height: container.value?.clientHeight || window.innerHeight,
    };
  }
  return {
    width: Math.min(688, container.value?.parentElement?.clientWidth || 688),
    height: props.height,
  };
};

const disposeGraph = () => {
  graphInstance?._destructor();
  graphInstance = undefined;
};

const handleResize = () => {
  if (!graphInstance || disposed) return;
  const { width, height } = getDimensions();
  graphInstance.width(width).height(height).zoomToFit(zoomDuration);
};

const toggleFullscreen = async () => {
  isFullscreen.value = !isFullscreen.value;
  await nextTick();
  handleResize();
};

const download = () => {
  const link = document.createElement("a");
  link.href = withBase(props.src);
  link.download = props.src.split("/").pop() || "graph.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
};

const showError = (error: unknown) => {
  if (disposed) return;
  errorMessage.value = error instanceof Error ? error.message : String(error);
  isLoading.value = false;
  disposeGraph();
};

onMounted(async () => {
  try {
    let data = props.data;
    if (!data) {
      const response = await fetch(withBase(props.src));
      if (!response.ok) throw new Error(`Failed to fetch: ${response.status}`);
      data = (await response.json()) as GraphData;
    }
    if (disposed || !container.value) return;

    groups = [...new Set(data.nodes.map((node) => node.group))];
    const { default: ForceGraph } = await import("force-graph");
    if (disposed || !container.value) return;

    const { width, height } = getDimensions();
    const instance = new ForceGraph(container.value);
    graphInstance = instance;
    instance
      .graphData(data)
      .width(width)
      .height(height)
      .nodeId("id")
      .nodeLabel("label")
      .nodeAutoColorBy("group")
      .nodeColor(nodeColor)
      .linkColor(resolvedLinkColor.value)
      .linkDirectionalParticles(1)
      .cooldownTicks(40)
      .onNodeClick((node) => {
        window.location.href = withBase(`/${node.id}`);
      });
    instance.onEngineStop(() => {
      if (!disposed) instance.zoomToFit(600, 40);
    });

    window.addEventListener("resize", handleResize);
    isLoading.value = false;
  } catch (error) {
    showError(error);
  }
});

watch([isDark, resolvedLinkColor], applyTheme);

onBeforeUnmount(() => {
  disposed = true;
  window.removeEventListener("resize", handleResize);
  disposeGraph();
});
</script>

<template>
  <div class="graph-wrapper" :class="{ 'is-fullscreen': isFullscreen }">
    <p v-if="isLoading" class="graph-status" role="status">Loading graph…</p>
    <p v-else-if="errorMessage !== null" class="graph-status graph-error" role="alert">
      Failed to load graph: {{ errorMessage }}
    </p>
    <div
      v-show="!isLoading && errorMessage === null"
      ref="container"
      class="graph-container"
      :style="{ height: isFullscreen ? '100dvh' : `${height}px` }"
    />
    <div v-if="showFullscreenButton || showDownloadButton" class="graph-controls">
      <button
        v-if="showFullscreenButton"
        class="graph-btn fullscreen-btn"
        :class="{ active: isFullscreen }"
        type="button"
        :aria-label="
          useFullscreenIcon ? (isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen') : undefined
        "
        :aria-pressed="isFullscreen"
        @click="toggleFullscreen"
      >
        <FullscreenIcon v-if="useFullscreenIcon" />
        <span v-else v-html="fullscreenLabel" />
      </button>
      <button
        v-if="showDownloadButton"
        class="graph-btn download-btn"
        type="button"
        :aria-label="useDownloadIcon ? 'Download graph JSON' : undefined"
        @click="download"
      >
        <DownloadIcon v-if="useDownloadIcon" />
        <span v-else v-html="downloadLabel" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.graph-wrapper {
  position: relative;
  margin: 20px 0;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  overflow: hidden;
  background-color: var(--vp-c-bg-soft);
  transition: all 0.3s ease;
}

.graph-wrapper.is-fullscreen {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  z-index: 100;
  margin: 0;
  border-radius: 0;
}

.graph-container {
  width: 100%;
}

.graph-status {
  margin: 0;
  padding: 40px 16px;
  text-align: center;
  color: var(--vp-c-text-2);
}

.graph-error {
  color: var(--vp-c-danger-1, #d44);
}

.graph-controls {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 110;
  display: flex;
  gap: 8px;
}

.graph-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 38px;
  border: 1px solid var(--vp-button-alt-border);
  border-radius: 20px;
  padding: 0 12px;
  line-height: 38px;
  font-size: 14px;
  color: var(--vp-button-alt-text);
  background-color: var(--vp-button-alt-bg);
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    border-color: var(--vp-button-alt-hover-border);
    color: var(--vp-button-alt-hover-text);
    background-color: var(--vp-button-alt-hover-bg);
  }
}

.graph-btn :deep(svg) {
  flex-shrink: 0;
  margin: 2px;
}

.graph-wrapper.is-fullscreen .fullscreen-btn {
  border-color: var(--vp-button-alt-active-border);
  color: var(--vp-button-alt-active-text);
  background: var(--vp-button-alt-active-bg);
}
</style>
