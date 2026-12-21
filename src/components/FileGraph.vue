<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { withBase } from "vitepress";
import type ForceGraph from "force-graph";
import type { GraphData } from "@/build";

const props = withDefaults(
  defineProps<{
    data?: GraphData;
    src?: string;
    height?: number;
    fullscreen?: boolean;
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
    <button
      v-if="fullscreen"
      class="fullscreen-btn alt"
      :class="{ active: isFullscreen }"
      type="button"
      :aria-pressed="isFullscreen"
      @click="toggleFullscreen"
    >
      {{ isFullscreen ? "Exit" : "Full Screen" }}
    </button>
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

.fullscreen-btn {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 110;
  border: 1px solid var(--vp-button-alt-border);
  border-radius: 20px;
  padding: 0 20px;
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

.graph-wrapper.is-fullscreen .fullscreen-btn {
  border-color: var(--vp-button-alt-active-border);
  color: var(--vp-button-alt-active-text);
  background: var(--vp-button-alt-active-bg);
}
</style>
