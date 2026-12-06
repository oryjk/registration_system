<script setup lang="ts">
import AppIcon from "@/components/ui/AppIcon.vue";
import type { MineAttendanceSummaryViewModel, MineAttendanceTab } from "../mineAttendanceState";

defineProps<{
  teamName?: string;
  summary: MineAttendanceSummaryViewModel;
}>();

const emit = defineEmits<{
  (event: "openStats", tab: MineAttendanceTab): void;
}>();

const quickEntries: Array<{ tab: MineAttendanceTab; label: string; icon: "calendar-days" | "trophy" | "star"; toneClass: string }> = [
  { tab: "records", label: "出勤记录", icon: "calendar-days", toneClass: "stats-quick-icon--indigo" },
  { tab: "ranking", label: "年度活跃榜", icon: "trophy", toneClass: "stats-quick-icon--amber" },
  { tab: "history", label: "历史活跃榜", icon: "star", toneClass: "stats-quick-icon--violet" },
];
</script>

<template>
  <view class="stats-hero-card">
    <view class="stats-hero-header">
      <view class="stats-hero-title-group">
        <text class="stats-hero-title">数据与出勤统计</text>
        <text v-if="teamName" class="stats-team-chip">{{ teamName }}</text>
      </view>
      <button
        class="stats-enter-btn"
        hover-class="stats-enter-btn--pressed"
        :hover-stay-time="100"
        @tap="emit('openStats', 'records')"
      >
        <text>进入统计</text>
        <text class="stats-enter-chevron">›</text>
      </button>
    </view>

    <view class="stats-kpis" @tap="emit('openStats', 'records')">
      <view class="stats-kpi">
        <text class="stats-kpi__val">{{ summary.yearAttendedLabel }}</text>
        <text class="stats-kpi__label">今年出勤场次</text>
      </view>
      <view class="stats-kpi">
        <text class="stats-kpi__val stats-kpi__val--accent">{{ summary.cumulativeStarsLabel }}</text>
        <text class="stats-kpi__label">累计参与星</text>
      </view>
      <view class="stats-kpi">
        <text class="stats-kpi__val">{{ summary.annualRankLabel }}</text>
        <text class="stats-kpi__label">年度活跃榜</text>
      </view>
    </view>

    <view class="stats-quick-links">
      <button
        v-for="entry in quickEntries"
        :key="entry.tab"
        class="stats-quick-btn"
        hover-class="stats-quick-btn--pressed"
        :hover-stay-time="100"
        @tap="emit('openStats', entry.tab)"
      >
        <view :class="['stats-quick-icon', entry.toneClass]">
          <AppIcon :name="entry.icon" size="32rpx" />
        </view>
        <text class="stats-quick-label">{{ entry.label }}</text>
      </button>
    </view>
  </view>
</template>

<style scoped>
.stats-hero-card {
  margin-top: 24rpx;
  padding: 32rpx;
  border-radius: 40rpx;
  background: #ffffff;
  box-shadow: 0 12rpx 40rpx rgba(31, 41, 88, 0.06);
}

.stats-hero-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.stats-hero-title-group {
  display: flex;
  align-items: center;
  gap: 14rpx;
  min-width: 0;
  flex: 1;
}

.stats-hero-title {
  font-size: 32rpx;
  font-weight: 600;
  color: #111827;
  line-height: 1.25;
  flex-shrink: 0;
}

.stats-team-chip {
  max-width: 220rpx;
  padding: 4rpx 16rpx;
  border-radius: 999rpx;
  background: #e8f8ee;
  color: #137a3a;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stats-enter-btn {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;
  margin: 0;
  padding: 8rpx 0 8rpx 12rpx;
  border: 0;
  background: transparent;
  color: #4657e6;
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1.2;
  flex-shrink: 0;
}

.stats-enter-btn::after,
.stats-quick-btn::after {
  border: 0;
}

.stats-enter-btn--pressed {
  opacity: 0.7;
}

.stats-enter-chevron {
  font-size: 30rpx;
  line-height: 1;
}

.stats-kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16rpx;
  margin: 24rpx 0 28rpx;
  padding: 24rpx 12rpx;
  border-radius: 28rpx;
  background: linear-gradient(135deg, #f6f8ff 0%, #f1f5ff 100%);
}

.stats-kpi {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  min-width: 0;
}

.stats-kpi__val {
  font-size: 44rpx;
  font-weight: 600;
  color: #111827;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.stats-kpi__val--accent {
  color: #5262f5;
}

.stats-kpi__label {
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #64748b;
  line-height: 1.3;
}

.stats-quick-links {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16rpx;
}

.stats-quick-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  margin: 0;
  padding: 20rpx 12rpx;
  border: 2rpx solid #e4eaf4;
  border-radius: 24rpx;
  background: #ffffff;
  color: #111827;
  line-height: 1.25;
}

.stats-quick-btn--pressed {
  background: #f1f5f9;
}

.stats-quick-icon {
  width: 56rpx;
  height: 56rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stats-quick-icon--indigo {
  background: #eef0ff;
}

.stats-quick-icon--amber {
  background: #fef3c7;
}

.stats-quick-icon--violet {
  background: #f3e8ff;
}

.stats-quick-label {
  font-size: 24rpx;
  font-weight: 600;
  color: #111827;
}
</style>
