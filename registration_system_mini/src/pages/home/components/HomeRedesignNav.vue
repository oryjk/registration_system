<script setup lang="ts">
import { computed, inject } from "vue";
import { APP_SCROLL_CONTROLLER } from "@/components/appScroll";
import FloatingLoginPrompt from "@/components/FloatingLoginPrompt.vue";
import type { TeamProfileViewModel } from "@/types/viewModels";
import { getCustomNavMetrics } from "@/utils/customNav";
import HomeTeamSwitcher from "./HomeTeamSwitcher.vue";

defineProps<{
  showTeamSwitcher: boolean;
  teams: TeamProfileViewModel[];
  currentTeamId?: number;
}>();

const emit = defineEmits<{
  (event: "switchTeam", teamId: number): void;
}>();

const navMetrics = getCustomNavMetrics();
const scrollController = inject(APP_SCROLL_CONTROLLER, null);

const shellStyle = computed(() => ({
  paddingTop: `${navMetrics.headerTop}px`,
}));

const rowStyle = computed(() => ({
  height: `${navMetrics.headerMinHeight}px`,
  paddingRight: `${navMetrics.capsuleReserveRight}px`,
}));

const DOUBLE_TAP_MS = 300;
let lastTapAt = 0;

function handleBarTap() {
  const now = Date.now();
  if (now - lastTapAt <= DOUBLE_TAP_MS) {
    lastTapAt = 0;
    if (scrollController) {
      scrollController.scrollToTop();
      return;
    }
    uni.pageScrollTo({ scrollTop: 0, duration: 300 });
    return;
  }
  lastTapAt = now;
}
</script>

<template>
  <view class="home-rd-nav-shell" :style="shellStyle" @tap="handleBarTap">
    <view class="home-rd-nav-row" :style="rowStyle">
      <view class="home-rd-nav-left" @tap.stop>
        <HomeTeamSwitcher
          v-if="showTeamSwitcher"
          :teams="teams"
          :current-team-id="currentTeamId"
          compact
          @switch-team="emit('switchTeam', $event)"
        />
      </view>
      <text class="home-rd-nav-title">约球开踢</text>
    </view>
  </view>
  <FloatingLoginPrompt />
</template>

<style scoped>
.home-rd-nav-shell {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 30;
  padding-left: 32rpx;
  padding-bottom: 14rpx;
  /* 与首页顶部清新绿茵渐变无缝衔接，滚动时呈现轻量雾面。 */
  background: linear-gradient(180deg, rgba(154, 232, 184, 0.94) 0%, rgba(176, 238, 200, 0.88) 100%);
  -webkit-backdrop-filter: blur(18px);
  backdrop-filter: blur(18px);
  box-sizing: border-box;
}

.home-rd-nav-row {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  box-sizing: border-box;
}

.home-rd-nav-left {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  max-width: 240rpx;
  min-width: 0;
}

.home-rd-nav-title {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 1;
  color: #1b2234;
  font-size: 32rpx;
  font-weight: 600;
  letter-spacing: 0.6rpx;
  line-height: 1;
  white-space: nowrap;
  pointer-events: none;
}
</style>
