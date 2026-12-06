<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import MembershipCrown from "@/components/ui/MembershipCrown.vue";
import { avatarParticipationLevel } from "@/components/ui/avatarParticipationLevel";
import type { AvatarItem } from "@/components/ui/avatarTypes";
import { useMinioImages } from "@/composables/useMinioImages";
import type { TeamMemberRegistrationCard } from "../detailState";
import { toRosterAvatarItem } from "../detailRedesignState";

export type RosterTabKey = "joined" | "leave" | "pending";

const { minioImageSrc } = useMinioImages();

const props = defineProps<{
  visible: boolean;
  title: string;
  initialTab?: RosterTabKey;
  hasTeamTabs: boolean;
  teamGroups: {
    joined: TeamMemberRegistrationCard[];
    leave: TeamMemberRegistrationCard[];
    pending: TeamMemberRegistrationCard[];
  };
  /** 散人/客队纯名单模式（无请假/未报名标签） */
  simpleList?: AvatarItem[];
}>();

const emit = defineEmits<{
  (event: "close"): void;
  (event: "avatarSelect", avatar: AvatarItem): void;
}>();

const activeTab = ref<RosterTabKey>(props.initialTab ?? "joined");
const failedImages = ref<Record<string, boolean>>({});

watch(
  () => [props.visible, props.initialTab] as const,
  ([visible, initial]) => {
    if (visible && initial) {
      activeTab.value = initial;
    }
  },
);

const displayList = computed<AvatarItem[]>(() => {
  if (!props.hasTeamTabs) {
    return props.simpleList ?? [];
  }
  const source =
    activeTab.value === "joined"
      ? props.teamGroups.joined
      : activeTab.value === "leave"
        ? props.teamGroups.leave
        : props.teamGroups.pending;
  return source.map(toRosterAvatarItem);
});

function imageKey(item: AvatarItem) {
  return `${item.id}:${item.avatarUrl || ""}`;
}

function levelOf(item: AvatarItem) {
  return avatarParticipationLevel(item.teamCumulativeParticipationPoints);
}

function rankClass(item: AvatarItem) {
  if ((item.teamParticipationPoints ?? 0) <= 0 || !item.teamParticipationRank) return "";
  if (item.teamParticipationRank === 1) return "roster-cell__lv--gold";
  if (item.teamParticipationRank === 2) return "roster-cell__lv--silver";
  if (item.teamParticipationRank === 3) return "roster-cell__lv--bronze";
  return "";
}

function handleSelectAvatar(item: AvatarItem) {
  emit("avatarSelect", item);
}
</script>

<template>
  <view v-if="visible" class="roster-overlay" @tap="emit('close')">
    <view class="roster-sheet" @tap.stop>
      <view class="roster-sheet__head">
        <text class="roster-sheet__title">{{ title }}</text>
        <view class="roster-sheet__close" hover-class="roster-sheet__close--pressed" @tap="emit('close')">
          <AppIcon name="x" size="30rpx" color="#475569" />
        </view>
      </view>

      <view v-if="hasTeamTabs" class="roster-sheet__tabs">
        <view
          :class="['roster-tab', activeTab === 'joined' ? 'roster-tab--joined' : '']"
          hover-class="roster-tab--pressed"
          @tap="activeTab = 'joined'"
        >
          <text>已报名 {{ teamGroups.joined.length }}</text>
        </view>
        <view
          :class="['roster-tab', activeTab === 'leave' ? 'roster-tab--leave' : '']"
          hover-class="roster-tab--pressed"
          @tap="activeTab = 'leave'"
        >
          <text>请假 {{ teamGroups.leave.length }}</text>
        </view>
        <view
          :class="['roster-tab', activeTab === 'pending' ? 'roster-tab--pending' : '']"
          hover-class="roster-tab--pressed"
          @tap="activeTab = 'pending'"
        >
          <text>未报名 {{ teamGroups.pending.length }}</text>
        </view>
      </view>

      <scroll-view scroll-y class="roster-sheet__body">
        <view v-if="displayList.length" class="roster-grid">
          <view
            v-for="item in displayList"
            :key="item.id"
            class="roster-cell"
            hover-class="roster-cell--pressed"
            @tap="handleSelectAvatar(item)"
          >
            <view class="roster-cell__avatar-wrap">
              <view v-if="item.isPaidMember" class="roster-cell__crown">
                <MembershipCrown width="44rpx" height="24rpx" />
              </view>
              <view
                :class="['roster-cell__circle', item.isPaidMember ? 'roster-cell__circle--vip' : '']"
                :style="{ backgroundColor: item.tone || '#2563eb' }"
              >
                <image
                  v-if="item.avatarUrl && !failedImages[imageKey(item)]"
                  class="roster-cell__img"
                  :src="minioImageSrc(item.avatarUrl)"
                  mode="aspectFill"
                  @error="minioImageSrc(item.avatarUrl) && (failedImages[imageKey(item)] = true)"
                />
                <text v-else class="roster-cell__initial">{{ Array.from(item.name.trim())[0] || "?" }}</text>
              </view>
            </view>
            <text class="roster-cell__name">{{ item.name }}</text>
            <text
              v-if="levelOf(item) !== null"
              :class="['roster-cell__lv', rankClass(item)]"
            >
              {{ levelOf(item) }}级
            </text>
          </view>
        </view>
        <view v-else class="roster-empty">
          <text>暂无人员</text>
        </view>
      </scroll-view>
    </view>
  </view>
</template>

<style scoped>
.roster-overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(15, 23, 42, 0.54);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.roster-sheet {
  width: 100%;
  max-height: 78vh;
  background: #ffffff;
  border-radius: 40rpx 40rpx 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

.roster-sheet__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 32rpx 34rpx 24rpx;
  border-bottom: 2rpx solid #eef1f6;
}

.roster-sheet__title {
  font-size: 32rpx;
  font-weight: 700;
  color: #111827;
}

.roster-sheet__close {
  width: 60rpx;
  height: 60rpx;
  border-radius: 999rpx;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
}

.roster-sheet__close--pressed {
  background: #e2e8f0;
}

.roster-sheet__tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16rpx;
  padding: 24rpx 32rpx 12rpx;
}

.roster-tab {
  border: 3rpx solid transparent;
  background: #f8fafc;
  border-radius: 22rpx;
  padding: 18rpx 12rpx;
  text-align: center;
  color: #475569;
  font-size: 26rpx;
  font-weight: 600;
}

.roster-tab--pressed {
  opacity: 0.8;
}

.roster-tab--joined {
  background: #e8f8ee;
  border-color: #16b954;
  color: #137a3a;
}

.roster-tab--leave {
  background: #fff6e0;
  border-color: #f59e0b;
  color: #9a5b08;
}

.roster-tab--pending {
  background: #eef2f6;
  border-color: #94a3b8;
  color: #334155;
}

.roster-sheet__body {
  max-height: 58vh;
  padding: 28rpx 32rpx 44rpx;
  box-sizing: border-box;
}

.roster-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 32rpx 16rpx;
}

.roster-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  padding-top: 16rpx;
  min-width: 0;
}

.roster-cell--pressed {
  opacity: 0.78;
}

.roster-cell__avatar-wrap {
  position: relative;
  width: 92rpx;
  height: 92rpx;
}

.roster-cell__crown {
  position: absolute;
  top: -16rpx;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  pointer-events: none;
}

.roster-cell__circle {
  width: 92rpx;
  height: 92rpx;
  border-radius: 999rpx;
  border: 4rpx solid #ffffff;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4rpx 12rpx rgba(15, 23, 42, 0.12);
  box-sizing: border-box;
}

.roster-cell__circle--vip {
  border-color: #f5b942;
}

.roster-cell__img {
  width: 100%;
  height: 100%;
}

.roster-cell__initial {
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 700;
}

.roster-cell__name {
  max-width: 100%;
  font-size: 24rpx;
  font-weight: 600;
  color: #111827;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.roster-cell__lv {
  font-size: 20rpx;
  font-weight: 600;
  padding: 2rpx 12rpx;
  border-radius: 999rpx;
  background: #f1f5f9;
  color: #64748b;
  font-variant-numeric: tabular-nums;
}

.roster-cell__lv--gold {
  background: #fef3c7;
  color: #b45309;
}

.roster-cell__lv--silver {
  background: #e2e8f0;
  color: #334155;
}

.roster-cell__lv--bronze {
  background: #ffedd5;
  color: #c2410c;
}

.roster-empty {
  text-align: center;
  padding: 64rpx 0;
  color: #94a3b8;
  font-size: 26rpx;
}
</style>
