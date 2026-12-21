<script setup lang="ts">
import DOMPurify from "dompurify";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";
import { useData, withBase } from "vitepress";
import type ForceGraph from "force-graph";
import type { NodeObject } from "force-graph";
import type { GraphData, GraphNode } from "@/build";
import { DownloadIcon, FullscreenIcon } from "@/components/icons";
import { useGraphFullscreen } from "@/composables/useGraphFullscreen";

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

const graphId = useId();
const graphDescriptionId = `${graphId}-description`;
const graphWrapper = ref<HTMLElement | null>(null);
const container = ref<HTMLElement | null>(null);
const {
  isFullscreen,
  toggle: toggleFullscreen,
  handleKeydown: handleFullscreenKeydown,
} = useGraphFullscreen(graphWrapper);
const graphNodes = ref<GraphNode[]>(props.data?.nodes ?? []);
const isLoading = ref(true);
const errorMessage = ref<string | null>(null);
const canRenderHtml = ref(false);
const prefersReducedMotion = ref(false);
let graphInstance: GraphInstance | undefined;
let disposed = false;
let fetchController: AbortController | undefined;
let resizeObserver: ResizeObserver | undefined;
let resizeTimeout: ReturnType<typeof setTimeout> | undefined;
let motionQuery: MediaQueryList | undefined;
const lightNodeColors = ["#1f78b4", "#33a02c", "#e31a1c", "#9a4d00", "#6a3d9a", "#b15928"];
const darkNodeColors = ["#8ecae6", "#90be6d", "#f94144", "#f9c74f", "#c77dff", "#f9844a"];
const lightLinkColor = "#666666";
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

const applyGraphStyle = () => {
  const instance = graphInstance;
  if (!instance) return;
  instance
    .nodeColor(nodeColor)
    .linkColor(resolvedLinkColor.value)
    .linkDirectionalParticles(prefersReducedMotion.value ? 0 : 1);
  if (prefersReducedMotion.value) instance.zoomToFit(0, 40);
};

const labelSanitizeOptions = {
  FORBID_TAGS: ["a", "button", "input", "select", "textarea", "form"],
};
const decodeLabel = (value?: string) => {
  if (!value) return "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};
const labelText = (value?: string) =>
  decodeLabel(value)
    .replace(/<[^>]*>/g, "")
    .trim();
const sanitizeLabel = (value?: string) =>
  canRenderHtml.value ? DOMPurify.sanitize(decodeLabel(value), labelSanitizeOptions) : "";
const fullscreenActionLabel = computed(() =>
  isFullscreen.value ? "Exit fullscreen" : "Enter fullscreen",
);
const showFullscreenButton = computed(() => props.fullscreen && props.fullscreenLabel !== "");
const showDownloadButton = computed(() => props.downloadLabel !== "");
const useFullscreenIcon = computed(() => props.fullscreenLabel === undefined);
const useDownloadIcon = computed(() => props.downloadLabel === undefined);
const graphLabel = computed(() => `File graph with ${graphNodes.value.length} pages`);
const nodeHref = (id: string) => {
  const path = id.split("/").map(encodeURIComponent).join("/");
  return withBase(`/${path}`);
};

const updateMotionPreference = () => {
  prefersReducedMotion.value = motionQuery?.matches ?? false;
};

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
  graphInstance
    .width(width)
    .height(height)
    .zoomToFit(prefersReducedMotion.value ? 0 : 400, 40);
};

const scheduleResize = () => {
  if (resizeTimeout !== undefined) clearTimeout(resizeTimeout);
  resizeTimeout = setTimeout(() => {
    resizeTimeout = undefined;
    handleResize();
  }, 100);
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

const navigateToNode = (id: string | number | undefined) => {
  if (id === undefined) return;
  window.location.href = nodeHref(String(id));
};

onMounted(async () => {
  canRenderHtml.value = DOMPurify.isSupported;
  motionQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : undefined;
  updateMotionPreference();
  motionQuery?.addEventListener?.("change", updateMotionPreference);

  try {
    let data = props.data;
    if (!data) {
      fetchController = new AbortController();
      const response = await fetch(withBase(props.src), { signal: fetchController.signal });
      if (!response.ok) throw new Error(`Failed to fetch: ${response.status}`);
      data = (await response.json()) as GraphData;
    }
    if (disposed || !container.value) return;

    graphNodes.value = data.nodes;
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
      .nodeColor(nodeColor)
      .linkColor(resolvedLinkColor.value)
      .linkDirectionalParticles(prefersReducedMotion.value ? 0 : 1)
      .cooldownTicks(40)
      .onNodeClick((node) => navigateToNode(node.id));
    instance.onEngineStop(() => {
      if (!disposed) instance.zoomToFit(prefersReducedMotion.value ? 0 : 600, 40);
    });

    if (typeof ResizeObserver !== "undefined" && container.value.parentElement) {
      resizeObserver = new ResizeObserver(scheduleResize);
      resizeObserver.observe(container.value.parentElement);
    }
    window.addEventListener("resize", scheduleResize);
    isLoading.value = false;
  } catch (error) {
    showError(error);
  }
});

watch([isDark, resolvedLinkColor, prefersReducedMotion], applyGraphStyle);
watch(isFullscreen, async () => {
  await nextTick();
  handleResize();
});

onBeforeUnmount(() => {
  disposed = true;
  fetchController?.abort();
  if (resizeTimeout !== undefined) clearTimeout(resizeTimeout);
  resizeObserver?.disconnect();
  motionQuery?.removeEventListener?.("change", updateMotionPreference);
  window.removeEventListener("resize", scheduleResize);
  disposeGraph();
});
</script>

<template>
  <div class="file-graph">
    <div
      ref="graphWrapper"
      class="graph-wrapper"
      :class="{ 'is-fullscreen': isFullscreen }"
      :aria-busy="isLoading"
      @keydown="handleFullscreenKeydown"
    >
      <p :id="graphDescriptionId" class="visually-hidden">
        Use the Graph pages list below for keyboard-accessible navigation.
      </p>
      <p v-if="isLoading" class="graph-status">Loading graph…</p>
      <p v-else-if="errorMessage !== null" class="graph-status graph-error" role="alert">
        Failed to load graph: {{ errorMessage }}
      </p>
      <div
        v-show="!isLoading && errorMessage === null"
        ref="container"
        class="graph-container"
        role="img"
        :aria-label="graphLabel"
        :aria-describedby="graphDescriptionId"
        :style="{ height: isFullscreen ? '100dvh' : `${height}px` }"
      />
      <div v-if="showFullscreenButton || showDownloadButton" class="graph-controls">
        <button
          v-if="showFullscreenButton"
          class="graph-btn fullscreen-btn"
          :class="{ active: isFullscreen }"
          type="button"
          :aria-label="
            useFullscreenIcon
              ? fullscreenActionLabel
              : labelText(fullscreenLabel) || fullscreenActionLabel
          "
          :aria-pressed="isFullscreen"
          @click="toggleFullscreen"
        >
          <FullscreenIcon v-if="useFullscreenIcon" />
          <span v-else-if="canRenderHtml" v-html="sanitizeLabel(fullscreenLabel)" />
          <span v-else>{{ labelText(fullscreenLabel) }}</span>
        </button>
        <button
          v-if="showDownloadButton"
          class="graph-btn download-btn"
          type="button"
          :aria-label="labelText(downloadLabel) || 'Download graph JSON'"
          @click="download"
        >
          <DownloadIcon v-if="useDownloadIcon" />
          <span v-else-if="canRenderHtml" v-html="sanitizeLabel(downloadLabel)" />
          <span v-else>{{ labelText(downloadLabel) }}</span>
        </button>
      </div>
    </div>
    <details v-if="graphNodes.length" class="graph-alternative">
      <summary>Graph pages</summary>
      <ul>
        <li v-for="node in graphNodes" :key="node.id">
          <a :href="nodeHref(node.id)">{{ node.label }}</a>
        </li>
      </ul>
    </details>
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
  transition:
    border-color 0.3s ease,
    background-color 0.3s ease;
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

.graph-alternative {
  margin: 0 0 20px;
  font-size: 14px;
}

.graph-alternative summary {
  cursor: pointer;
}

.graph-alternative ul {
  margin: 8px 0 0;
  padding-left: 20px;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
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
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease;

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
