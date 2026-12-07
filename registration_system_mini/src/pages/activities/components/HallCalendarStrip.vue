<script setup lang="ts">
import type { HallCalendarDay } from "../hallMatchState";

defineProps<{
  days: HallCalendarDay[];
  selectedKey: string;
}>();

const emit = defineEmits<{
  (event: "select", key: string): void;
}>();
</script>

<template>
  <scroll-view class="hall-calendar" scroll-x :show-scrollbar="false">
    <view class="hall-calendar-track">
      <view
        :class="['hall-calendar-item', 'ui-subtle-control', selectedKey === '' ? 'hall-calendar-item-active' : '']"
        @tap="emit('select', '')"
      >
        <text class="hall-calendar-badge">全部</text>
        <text class="hall-calendar-day">不限</text>
      </view>
      <view
        v-for="day in days"
        :key="day.key"
        :class="['hall-calendar-item', 'ui-subtle-control', selectedKey === day.key ? 'hall-calendar-item-active' : '']"
        @tap="emit('select', day.key)"
      >
        <text class="hall-calendar-badge">{{ day.badgeLabel }}</text>
        <text class="hall-calendar-day">{{ day.dayNumber }}</text>
      </view>
    </view>
  </scroll-view>
</template>

<style scoped>
@import "@/styles/list-surfaces.css";
.hall-calendar {
  width: 100%;
  white-space: nowrap;
}

.hall-calendar-track {
  display: inline-flex;
  gap: 14rpx;
  padding: 4rpx;
}

.hall-calendar-item {
  display: flex;
  width: 104rpx;
  flex-shrink: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  padding: 14rpx 0;
  border: 2rpx solid var(--ui-color-line);
  border-radius: var(--ui-radius-button);
  background: var(--ui-color-surface);
  box-sizing: border-box;
  transition: background-color var(--ui-motion-switch-duration) var(--ui-motion-ease-out), color var(--ui-motion-switch-duration) var(--ui-motion-ease-out), border-color var(--ui-motion-switch-duration) var(--ui-motion-ease-out);
}

.hall-calendar-item-active {
  border-color: var(--ui-color-text);
  background: var(--ui-color-text);
}

.hall-calendar-badge {
  font-size: 20rpx;
  font-weight: 400;
  color: var(--ui-color-text-muted);
}

.hall-calendar-item-active .hall-calendar-badge {
  color: var(--ui-color-accent-soft);
}

.hall-calendar-day {
  font-size: 34rpx;
  font-weight: 600;
  color: var(--ui-color-text);
  font-variant-numeric: tabular-nums;
}

.hall-calendar-item-active .hall-calendar-day {
  color: var(--ui-color-text-inverse);
}

/* #ifdef MP-WEIXIN */
.hall-calendar-track { gap: 12rpx; padding: 4rpx 0; }
.hall-calendar { padding: 18rpx 16rpx; border: 2rpx solid rgba(120, 134, 210, 0.12); border-radius: 32rpx; background: rgba(255, 255, 255, 0.94); box-shadow: 0 8rpx 26rpx rgba(30, 41, 82, 0.055); box-sizing: border-box; }
.hall-calendar-item { width: 108rpx; border: 2rpx solid transparent; padding: 14rpx 0; background: #f4f6fc; border-radius: 24rpx; }
.hall-calendar-item-active { background: linear-gradient(180deg, #5e6cf8 0%, #5260f0 100%); border-color: transparent; box-shadow: 0 10rpx 24rpx rgba(88, 102, 246, 0.28); }
.hall-calendar-day { font-size: 30rpx; font-weight: 700; color: #1b2234; }
.hall-calendar-badge { font-size: 21rpx; font-weight: 600; color: #64748b; }
.hall-calendar-item-active .hall-calendar-badge { color: rgba(255, 255, 255, 0.9); font-weight: 600; }
.hall-calendar-item-active .hall-calendar-day { color: #ffffff; }
/* #endif */
</style>
