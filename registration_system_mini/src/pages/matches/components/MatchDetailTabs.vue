<script setup lang="ts">
import type { MatchDetailTabItem, MatchDetailTabKey } from "../detailRedesignState";

defineProps<{
  tabs: MatchDetailTabItem[];
  activeTab: MatchDetailTabKey;
}>();

const emit = defineEmits<{
  (event: "select", tab: MatchDetailTabKey): void;
}>();
</script>

<template>
  <view class="detail-tabs">
    <view
      v-for="tab in tabs"
      :key="tab.key"
      :class="['detail-tab', activeTab === tab.key ? 'detail-tab--active' : '']"
      hover-class="detail-tab--pressed"
      @tap="emit('select', tab.key)"
    >
      <text class="detail-tab__label">{{ tab.label }}</text>
      <text v-if="tab.badge" class="detail-tab__badge">{{ tab.badge }}</text>
      <view v-if="activeTab === tab.key" class="detail-tab__indicator" />
    </view>
  </view>
</template>

<style scoped>
.detail-tabs {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: stretch;
  background: #ffffff;
  border-bottom: 2rpx solid #eef1f6;
  padding: 0 24rpx;
  box-sizing: border-box;
}

.detail-tab {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  padding: 26rpx 12rpx 24rpx;
  color: #374151;
}

.detail-tab--pressed {
  opacity: 0.72;
}

.detail-tab__label {
  font-size: 30rpx;
  font-weight: 500;
  line-height: 1.25;
}

.detail-tab--active .detail-tab__label {
  color: #119844;
  font-weight: 700;
}

.detail-tab__indicator {
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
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
