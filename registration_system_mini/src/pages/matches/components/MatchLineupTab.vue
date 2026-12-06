<script setup lang="ts">
import { computed } from "vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import type { MatchLineupPlayer, MatchLineupRecord, PitchSlotView } from "@/types/lineup";
import { getFormation } from "../lineup/formations";
import { buildPitchSlots } from "../lineup/helpers";
import LineupPitch from "../lineup/components/LineupPitch.vue";
import LineupSubList from "../lineup/components/LineupSubList.vue";

const props = defineProps<{
  savedLineup: MatchLineupRecord | null;
  lineupSummaryText: string;
  myLineupRoleText: string;
  canEditLineup: boolean;
  currentUserId?: number | null;
}>();

const emit = defineEmits<{
  (event: "openLineup"): void;
}>();

const pitchSlots = computed<PitchSlotView[]>(() => {
  const lineup = props.savedLineup;
  if (!lineup) return [];
  const playersById: Record<number, MatchLineupPlayer> = {};
  for (const player of lineup.players ?? []) {
    playersById[player.user_id] = player;
  }
  const formationSlots = getFormation(lineup.players_per_team, lineup.formation);
  return buildPitchSlots(lineup.slots ?? [], formationSlots, playersById);
});

const hasAnySubs = computed(() => pitchSlots.value.some((slot) => slot.subs.length > 0));
</script>

<template>
  <view class="lineup-tab">
    <view v-if="savedLineup" class="lineup-card">
      <view class="lineup-head">
        <view class="lineup-head__left">
          <text class="lineup-head__title">本场阵型</text>
          <text v-if="lineupSummaryText" class="lineup-head__badge">{{ lineupSummaryText }}</text>
        </view>
        <view
          class="lineup-head__link"
          hover-class="lineup-head__link--pressed"
          @tap="emit('openLineup')"
        >
          <text>{{ canEditLineup ? "调整阵型" : "全屏查看" }}</text>
          <AppIcon name="chevron-right" size="24rpx" color="#119844" />
        </view>
      </view>

      <view v-if="myLineupRoleText" class="lineup-my-role">
        <AppIcon name="star" size="26rpx" color="#137a3a" />
        <text class="lineup-my-role__text">{{ myLineupRoleText }}</text>
      </view>

      <view class="lineup-pitch-wrap">
        <LineupPitch
          :players="pitchSlots"
          :readonly="true"
          :current-user-id="currentUserId"
        />
      </view>
    </view>

    <view v-if="savedLineup && hasAnySubs" class="lineup-subs-wrap">
      <LineupSubList
        :slots="pitchSlots"
        :readonly="true"
        :current-user-id="currentUserId"
      />
    </view>

    <view v-if="!savedLineup" class="lineup-empty-card">
      <view class="lineup-empty-icon">
        <AppIcon name="clipboard-list" size="48rpx" color="#119844" />
      </view>
      <text class="lineup-empty-title">暂未发布本场阵型</text>
      <text class="lineup-empty-desc">
        {{ canEditLineup ? "现在可以按已报名球员拖拽排阵并指定各位置替补。" : "等待队长或领队排阵后，即可在此查看首发与替补站位。" }}
      </text>
      <button
        v-if="canEditLineup"
        class="lineup-empty-btn"
        hover-class="lineup-empty-btn--pressed"
        @tap="emit('openLineup')"
      >
        去排阵型
      </button>
    </view>
  </view>
</template>

<style scoped>
.lineup-tab {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.lineup-card {
  background: #ffffff;
  border-radius: 32rpx;
  padding: 32rpx;
  box-shadow: 0 8rpx 32rpx rgba(31, 41, 88, 0.055);
  box-sizing: border-box;
}

.lineup-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 22rpx;
}

.lineup-head__left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14rpx;
  min-width: 0;
}

.lineup-head__title {
  font-size: 32rpx;
  font-weight: 700;
  color: #111827;
}

.lineup-head__badge {
  font-size: 22rpx;
  font-weight: 600;
  padding: 4rpx 16rpx;
  border-radius: 999rpx;
  background: #e8f8ee;
  color: #137a3a;
}

.lineup-head__link {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;
  color: #119844;
  font-size: 26rpx;
  font-weight: 600;
  flex-shrink: 0;
}

.lineup-head__link--pressed {
  opacity: 0.72;
}

.lineup-my-role {
  display: inline-flex;
  align-items: center;
  gap: 10rpx;
  padding: 12rpx 22rpx;
  border-radius: 20rpx;
  background: #e8f8ee;
  margin-bottom: 22rpx;
}

.lineup-my-role__text {
  color: #137a3a;
  font-size: 25rpx;
  font-weight: 600;
  line-height: 1.35;
}

.lineup-pitch-wrap {
  width: 100%;
}

.lineup-subs-wrap {
  width: 100%;
}

.lineup-empty-card {
  background: #ffffff;
  border-radius: 32rpx;
  padding: 64rpx 36rpx;
  box-shadow: 0 8rpx 32rpx rgba(31, 41, 88, 0.055);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 16rpx;
  box-sizing: border-box;
}

.lineup-empty-icon {
  width: 96rpx;
  height: 96rpx;
  border-radius: 999rpx;
  background: #e8f8ee;
  display: flex;
  align-items: center;
  justify-content: center;
}

.lineup-empty-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #111827;
}

.lineup-empty-desc {
  font-size: 25rpx;
  line-height: 1.55;
  color: #64748b;
  max-width: 520rpx;
}

.lineup-empty-btn {
  margin-top: 10rpx;
  padding: 0 44rpx;
  height: 80rpx;
  line-height: 80rpx;
  border-radius: 999rpx;
  border: 0;
  background: linear-gradient(135deg, #1ec95c 0%, #13a94b 100%);
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 700;
}

.lineup-empty-btn::after {
  border: 0;
}

.lineup-empty-btn--pressed {
  opacity: 0.88;
}
</style>
