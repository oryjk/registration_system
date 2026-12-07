import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, watch, type WatchSource } from "vue";

export interface UseSwipeTabHeightOptions {
  /** 返回当前激活面板的 CSS 选择器（例如 `#pane-signup`）。 */
  getActiveSelector: () => string;
  /** 任意数据/Tab 变化触发重新测高的依赖源。 */
  deps: WatchSource<unknown> | WatchSource<unknown>[];
  /** 最小高度（px），确保空态下仍有舒适的左右滑动手势热区。 */
  minHeightPx?: number;
  /** 首帧二次校准延迟（ms），等待异步图片或字体撑开。 */
  settleDelayMs?: number;
}

/**
 * 为横向 `<swiper>` Tab 内容容器提供精准动态高度测量：
 * 保持整页自然纵向滚动的同时，支持左右滑动跟手切换与平滑高度过渡。
 */
export function useSwipeTabHeight(options: UseSwipeTabHeightOptions) {
  const minHeightPx = options.minHeightPx ?? 210;
  const settleDelayMs = options.settleDelayMs ?? 90;
  const instance = getCurrentInstance();
  const swiperHeightPx = ref<number>(minHeightPx);

  let measureVersion = 0;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;
  let lateSettleTimer: ReturnType<typeof setTimeout> | null = null;

  const swiperStyle = computed(() => ({
    height: `${Math.max(swiperHeightPx.value, minHeightPx)}px`,
  }));

  function runMeasure(selector: string, version: number) {
    const proxy = instance?.proxy;
    if (!proxy || !selector || typeof uni.createSelectorQuery !== "function") return;
    uni
      .createSelectorQuery()
      .in(proxy)
      .select(selector)
      .boundingClientRect((rect) => {
        if (version !== measureVersion) return;
        const box = Array.isArray(rect) ? rect[0] : rect;
        if (box && typeof box.height === "number" && box.height > 0) {
          swiperHeightPx.value = Math.max(Math.ceil(box.height) + 8, minHeightPx);
        }
      })
      .exec();
  }

  function clearTimers() {
    if (settleTimer) {
      clearTimeout(settleTimer);
      settleTimer = null;
    }
    if (lateSettleTimer) {
      clearTimeout(lateSettleTimer);
      lateSettleTimer = null;
    }
  }

  function scheduleMeasure() {
    const selector = options.getActiveSelector();
    const version = ++measureVersion;
    clearTimers();
    void nextTick(() => {
      runMeasure(selector, version);
      settleTimer = setTimeout(() => {
        settleTimer = null;
        runMeasure(selector, version);
      }, settleDelayMs);
      lateSettleTimer = setTimeout(() => {
        lateSettleTimer = null;
        runMeasure(selector, version);
      }, Math.max(settleDelayMs * 3, 320));
    });
  }

  watch(options.deps, () => {
    scheduleMeasure();
  });

  onMounted(() => {
    scheduleMeasure();
  });

  onBeforeUnmount(() => {
    measureVersion++;
    clearTimers();
  });

  return {
    swiperHeightPx,
    swiperStyle,
    scheduleMeasure,
  };
}
