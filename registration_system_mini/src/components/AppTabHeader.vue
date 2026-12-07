<script setup lang="ts">
import { computed, inject, ref } from "vue";
import { getCustomNavMetrics } from "@/utils/customNav";
import { APP_SCROLL_CONTROLLER } from "@/components/appScroll";
import FloatingLoginPrompt from "@/components/FloatingLoginPrompt.vue";
// #ifdef MP-WEIXIN
import AppIcon from "@/components/ui/AppIcon.vue";
// #endif
// #ifdef H5
import H5TestLoginPanel from "@/components/H5TestLoginPanel.vue";
// #endif

const props = withDefaults(
  defineProps<{
    title: string;
    showBack?: boolean;
    plain?: boolean;
  }>(),
  {
    showBack: false,
    plain: false,
  },
);

const navMetrics = getCustomNavMetrics();

const shellStyle = computed(() => ({
  paddingTop: `${navMetrics.headerTop}px`,
}));

const contentStyle = computed(() => ({
  minHeight: `${navMetrics.headerMinHeight}px`,
  paddingRight: `${navMetrics.capsuleReserveRight}px`,
}));

// 保留原生胶囊的高度与安全区，内部使用独立导航按钮。
const capsuleStyle = computed(() => ({
  height: `${navMetrics.headerMinHeight}px`,
}));

const DOUBLE_TAP_SCROLL_INTERVAL_MS = 300;
let lastHeaderTapAt = 0;

/** 双击头部任意空白区域平滑回到页面顶部（胶囊内返回/回首页已 stop，不参与判定）。 */
// scroll-view 滚动架构的页面注入控制器；未注入的页面维持原生页面滚动。
const scrollController = inject(APP_SCROLL_CONTROLLER, null);

function handleHeaderTap() {
  const now = Date.now();
  if (now - lastHeaderTapAt <= DOUBLE_TAP_SCROLL_INTERVAL_MS) {
    lastHeaderTapAt = 0;
    if (scrollController) {
      scrollController.scrollToTop();
      return;
    }
    uni.pageScrollTo({ scrollTop: 0, duration: 300 });
    return;
  }
  lastHeaderTapAt = now;
}

function handleBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
    return;
  }

  uni.switchTab({
    url: "/pages/home/index",
  });
}

function isCurrentPageHome() {
  const pages = getCurrentPages();
  const current = pages[pages.length - 1];
  return current?.route === "pages/home/index";
}

// 首页自身不显示回首页入口；页面创建时判定一次即可（switchTab 会重建页面）。
const showHomeEntry = ref(!isCurrentPageHome());

function handleHome() {
  uni.switchTab({
    url: "/pages/home/index",
  });
}

</script>

<template>
  <view :class="['app-tab-header-shell', props.plain ? 'app-tab-header-shell-plain' : '']" :style="shellStyle">
    <view class="app-tab-header" :style="contentStyle" @tap="handleHeaderTap">
      <view class="app-tab-header-left">
        <view
          v-if="props.showBack || showHomeEntry"
          class="app-tab-header-capsule"
          :style="capsuleStyle"
        >
          <view
            v-if="props.showBack"
            class="app-tab-header-capsule-side"
            hover-class="app-tab-header-capsule-side--pressed"
            :hover-stay-time="100"
            role="button"
            aria-label="返回上一页"
            @tap.stop="handleBack"
          >
            <!-- #ifdef MP-WEIXIN -->
            <AppIcon name="chevron-left" size="var(--ui-icon-control)" />
            <!-- #endif -->
            <!-- #ifndef MP-WEIXIN -->
            <wd-icon name="arrow-left" size="36rpx" />
            <!-- #endif -->
          </view>
          <!-- #ifdef MP-WEIXIN -->
          <view v-if="props.showBack && showHomeEntry" class="app-tab-header-capsule-divider" aria-hidden="true" />
          <!-- #endif -->
          <view
            v-if="showHomeEntry"
            class="app-tab-header-capsule-side"
            hover-class="app-tab-header-capsule-side--pressed"
            :hover-stay-time="100"
            role="button"
            aria-label="回到首页"
            @tap.stop="handleHome"
          >
            <!-- #ifdef MP-WEIXIN -->
            <AppIcon name="house" size="var(--ui-icon-md)" />
            <!-- #endif -->
            <!-- #ifndef MP-WEIXIN -->
            <wd-icon name="home" size="34rpx" />
            <!-- #endif -->
          </view>
        </view>
        <!-- 具名 title slot：允许页面替换标题区（如首页的球队切换器 + 搜索入口）；不传时回落到 title 文本。 -->
        <slot name="title">
          <text class="app-tab-header-title">{{ props.title }}</text>
        </slot>
      </view>
    </view>
  </view>

  <FloatingLoginPrompt />

  <!-- #ifdef H5 -->
  <H5TestLoginPanel />
  <!-- #endif -->
</template>

<style scoped>
.app-tab-header-shell {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 30;
  padding-left: 28rpx;
  padding-right: 28rpx;
  padding-bottom: 14rpx;
  /* 顶部与悬浮底栏共用玻璃材质，保持无分割线。 */
  background: var(--ui-glass-bg);
  -webkit-backdrop-filter: var(--ui-glass-filter);
  backdrop-filter: var(--ui-glass-filter);
  box-shadow: var(--ui-glass-header-shadow);
  border-bottom: none;
  box-sizing: border-box;
}

.app-tab-header-shell-plain {
  background: transparent;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  box-shadow: none;
  border-bottom: none;
}

.app-tab-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  width: 100%;
  box-sizing: border-box;
}

.app-tab-header-left {
  flex: 1;
  display: flex;
  align-items: center;
  /* #ifdef MP-WEIXIN */
  gap: 12rpx;
  /* #endif */
  /* #ifndef MP-WEIXIN */
  gap: 14rpx;
  /* #endif */
  min-width: 0;
}

.app-tab-header-capsule {
  display: inline-flex;
  /* #ifdef MP-WEIXIN */
  align-items: center;
  gap: 0;
  padding: 0 4rpx;
  background: var(--ui-color-neutral-bg);
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 999rpx;
  box-sizing: border-box;
  /* #endif */
  /* #ifndef MP-WEIXIN */
  align-items: stretch;
  gap: 8rpx;
  /* #endif */
  flex-shrink: 0;
}

/* #ifdef MP-WEIXIN */
.app-tab-header-capsule-divider {
  width: 2rpx;
  height: 26rpx;
  background: rgba(15, 23, 42, 0.14);
  border-radius: 1rpx;
  flex-shrink: 0;
}
/* #endif */

.app-tab-header-capsule-side {
  /* #ifdef MP-WEIXIN */
  width: 50rpx;
  height: 100%;
  background: transparent;
  border-radius: 999rpx;
  /* #endif */
  /* #ifndef MP-WEIXIN */
  width: 60rpx;
  background: var(--ui-color-neutral-bg);
  border-radius: 18rpx;
  /* #endif */
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--ui-color-text);
  transition: transform var(--ui-motion-press-duration) var(--ui-motion-ease-out), background-color var(--ui-motion-press-duration) ease;
}

.app-tab-header-capsule-side--pressed {
  background: var(--ui-color-accent-soft);
  transform: scale(0.92);
}

.app-tab-header-title {
  min-width: 0;
  flex: 1;
  font-size: 30rpx;
  line-height: 1.4;
  font-weight: 600;
  color: var(--ui-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* #ifdef MP-WEIXIN */
.app-tab-header-capsule { gap: var(--ui-space-1); }
.app-tab-header-capsule-side { width: var(--ui-control-min-height); border-radius: var(--ui-header-control-radius); background: var(--ui-control-plain-bg); }
.app-tab-header-capsule-side--pressed { background: var(--ui-control-subtle-bg); }
.app-tab-header-title { font-size: var(--ui-text-title); font-weight: var(--ui-font-weight-heading); }
/* #endif */
@media (prefers-reduced-motion: reduce) {
  .app-tab-header-capsule-side { transition: none; }
  .app-tab-header-capsule-side--pressed { transform: none; }
}
</style>
