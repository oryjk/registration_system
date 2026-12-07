<script setup lang="ts">
import { computed } from "vue";
import type { MatchDetailTabItem, MatchDetailTabKey } from "../detailRedesignState";

const props = defineProps<{
  tabs: MatchDetailTabItem[];
  activeTab: MatchDetailTabKey;
}>();

const emit = defineEmits<{
  (event: "select", tab: MatchDetailTabKey): void;
}>();

const activeIndex = computed(() => {
  const idx = props.tabs.findIndex((tab) => tab.key === props.activeTab);
  return idx >= 0 ? idx : 0;
});

const indicatorTrackStyle = computed(() => {
  const count = Math.max(props.tabs.length, 1);
  return {
    width: `${100 / count}%`,
    transform: `translateX(${activeIndex.value * 100}%)`,
  };
});
</script>

<template>
  <view class="detail-tabs">
    <view class="detail-tabs__inner">
      <view
        v-for="tab in tabs"
        :key="tab.key"
        :class="['detail-tab', activeTab === tab.key ? 'detail-tab--active' : '']"
        hover-class="detail-tab--pressed"
        @tap="emit('select', tab.key)"
      >
        <view class="detail-tab__content">
          <text class="detail-tab__label">{{ tab.label }}</text>
          <text v-if="tab.badge" class="detail-tab__badge">{{ tab.badge }}</text>
        </view>
      </view>
      <view v-if="tabs.length" class="detail-tabs__indicator-track" :style="indicatorTrackStyle" aria-hidden="true">
        <view class="detail-tab__indicator" />
      </view>
    </view>
  </view>
</template>

<style scoped>
.detail-tabs {
  position: relative;
  z-index: 20;
  flex-shrink: 0;
  background: #ffffff;
  border-bottom: 2rpx solid #eef1f6;
  padding: 0 24rpx;
  box-sizing: border-box;
}

.detail-tabs__inner {
  position: relative;
  display: flex;
  align-items: stretch;
  width: 100%;
}

.detail-tab {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 26rpx 12rpx 24rpx;
  color: #4b5563;
}

.detail-tab--pressed {
  opacity: 0.72;
}

.detail-tab__content {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  transform: scale(1);
  transform-origin: center bottom;
  transition: transform 240ms cubic-bezier(0.34, 1.45, 0.64, 1);
}

.detail-tab--active .detail-tab__content {
  transform: scale(1.12);
}

.detail-tab__label {
  font-size: 29rpx;
  font-weight: 500;
  line-height: 1.25;
  transition: color 220ms ease;
}

.detail-tab--active .detail-tab__label {
  color: #119844;
  font-weight: 700;
}

.detail-tabs__indicator-track {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 6rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  transition: transform 260ms cubic-bezier(0.34, 1.28, 0.64, 1);
  will-change: transform;
}

.detail-tab__indicator {
  width: 56rpx;
  height: 6rpx;
  border-radius: 6rpx 6rpx 0 0;
  background: #16b954;
}

.detail-tab__badge {
  font-size: 20rpx;
  font-weight: 600;
  padding: 2rpx 10rpx;
  border-radius: 999rpx;
  background: #fef2f2;
  color: #dc2626;
  line-height: 1.3;
}
</style>
