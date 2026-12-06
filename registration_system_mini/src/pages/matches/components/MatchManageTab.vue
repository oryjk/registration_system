<script setup lang="ts">
import AppIcon from "@/components/ui/AppIcon.vue";

defineProps<{
  canEditMatch: boolean;
  canManageShareBg: boolean;
  shareBgBusy: boolean;
  canRecordScore: boolean;
  hasRecordedScore: boolean;
  canFinishMatch: boolean;
  canCancelMatch: boolean;
  submittingStatus: boolean;
}>();

const emit = defineEmits<{
  (event: "openLineup"): void;
  (event: "openPoster"): void;
  (event: "openShareBg"): void;
  (event: "openEditor"): void;
  (event: "openScore"): void;
  (event: "openFinish"): void;
  (event: "cancelMatch"): void;
}>();
</script>

<template>
  <view class="manage-tab">
    <view class="manage-card">
      <view class="manage-head">
        <text class="manage-title">比赛管理</text>
        <text class="manage-chip">仅管理者可见</text>
      </view>

      <view class="manage-grid">
        <button
          v-if="canEditMatch"
          class="manage-btn manage-btn--primary"
          hover-class="manage-btn--pressed"
          :disabled="submittingStatus"
          @tap="emit('openLineup')"
        >
          <AppIcon name="clipboard-list" size="30rpx" color="#137a3a" />
          <text>排阵型</text>
        </button>

        <button
          class="manage-btn"
          hover-class="manage-btn--pressed"
          :disabled="submittingStatus"
          @tap="emit('openPoster')"
        >
          <AppIcon name="image" size="30rpx" color="#111827" />
          <text>生成海报</text>
        </button>

        <button
          v-if="canManageShareBg"
          class="manage-btn"
          hover-class="manage-btn--pressed"
          :disabled="submittingStatus || shareBgBusy"
          @tap="emit('openShareBg')"
        >
          <AppIcon name="camera" size="30rpx" color="#111827" />
          <text>分享背景</text>
        </button>

        <button
          v-if="canEditMatch"
          class="manage-btn"
          hover-class="manage-btn--pressed"
          :disabled="submittingStatus"
          @tap="emit('openEditor')"
        >
          <AppIcon name="pencil" size="30rpx" color="#111827" />
          <text>修改比赛</text>
        </button>

        <button
          v-if="canRecordScore"
          class="manage-btn"
          hover-class="manage-btn--pressed"
          :disabled="submittingStatus"
          @tap="emit('openScore')"
        >
          <AppIcon name="football" size="30rpx" color="#111827" />
          <text>{{ hasRecordedScore ? "修改比分" : "录入比分" }}</text>
        </button>

        <button
          v-if="canFinishMatch && !canCancelMatch"
          class="manage-btn"
          hover-class="manage-btn--pressed"
          :disabled="submittingStatus"
          @tap="emit('openFinish')"
        >
          <AppIcon name="flag" size="30rpx" color="#111827" />
          <text>结束比赛</text>
        </button>

        <button
          v-if="canCancelMatch"
          class="manage-btn manage-btn--danger"
          hover-class="manage-btn--pressed"
          :disabled="submittingStatus"
          @tap="emit('cancelMatch')"
        >
          <AppIcon name="circle-x" size="30rpx" color="#c83232" />
          <text>{{ submittingStatus ? "处理中…" : "取消比赛" }}</text>
        </button>
      </view>
    </view>

    <!-- 接约申请与收尾卡复用既有组件 -->
    <slot name="applications" />
    <slot name="finish" />
    <slot name="score" />
  </view>
</template>

<style scoped>
.manage-tab {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.manage-card {
  background: #ffffff;
  border-radius: 32rpx;
  padding: 32rpx;
  box-shadow: 0 8rpx 32rpx rgba(31, 41, 88, 0.055);
  box-sizing: border-box;
}

.manage-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 24rpx;
}

.manage-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #111827;
}

.manage-chip {
  font-size: 22rpx;
  font-weight: 600;
  padding: 4rpx 16rpx;
  border-radius: 999rpx;
  background: #f1f5f9;
  color: #475569;
}

.manage-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20rpx;
}

.manage-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  margin: 0;
  padding: 26rpx 20rpx;
  min-height: 92rpx;
  border-radius: 24rpx;
  border: 2rpx solid #dde3ee;
  background: #f8fafc;
  color: #111827;
  font-size: 28rpx;
  font-weight: 600;
  line-height: 1.25;
  box-sizing: border-box;
}

.manage-btn::after {
  border: 0;
}

.manage-btn--primary {
  background: #e8f8ee;
  border-color: transparent;
  color: #137a3a;
}

.manage-btn--danger {
  background: #feeceb;
  border-color: transparent;
  color: #c83232;
}

.manage-btn--pressed {
  opacity: 0.8;
}

.manage-btn[disabled] {
  opacity: 0.5;
}
</style>
