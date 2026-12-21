import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from "vue";

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => void | Promise<void>;
};
type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void | Promise<void>;
  webkitCancelFullScreen?: () => void;
};

export function useGraphFullscreen(target: Ref<HTMLElement | null>) {
  const native = ref(false);
  const pseudo = ref(false);
  const isFullscreen = computed(() => native.value || pseudo.value);
  let previouslyFocused: HTMLElement | null = null;

  const getFullscreenElement = () =>
    document.fullscreenElement || (document as FullscreenDocument).webkitFullscreenElement;
  const restoreFocus = () => {
    if (previouslyFocused?.isConnected) previouslyFocused.focus();
    previouslyFocused = null;
  };

  watch(isFullscreen, (value, wasFullscreen) => {
    if (wasFullscreen && !value) restoreFocus();
  });

  const syncFullscreen = () => {
    native.value = getFullscreenElement() === target.value;
  };

  const toggle = async () => {
    const entering = !isFullscreen.value;
    if (entering) {
      if (!target.value) return;
      previouslyFocused =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }

    const element = target.value as FullscreenElement | null;
    const doc = document as FullscreenDocument;
    try {
      if (pseudo.value) {
        pseudo.value = false;
      } else if (getFullscreenElement()) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
        else doc.webkitCancelFullScreen?.();
      } else if (element?.requestFullscreen) {
        await element.requestFullscreen();
      } else if (element?.webkitRequestFullscreen) {
        await element.webkitRequestFullscreen();
      } else {
        pseudo.value = true;
      }
    } catch (error) {
      console.error("Fullscreen toggle failed:", error);
      if (entering) pseudo.value = true;
    }
  };

  const handleKeydown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && isFullscreen.value) {
      event.preventDefault();
      void toggle();
    }
  };

  onMounted(() => {
    document.addEventListener("fullscreenchange", syncFullscreen);
    document.addEventListener("webkitfullscreenchange", syncFullscreen);
  });
  onBeforeUnmount(() => {
    document.removeEventListener("fullscreenchange", syncFullscreen);
    document.removeEventListener("webkitfullscreenchange", syncFullscreen);
  });

  return { isFullscreen, toggle, handleKeydown };
}
