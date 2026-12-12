<script setup lang="ts">
import { computed, ref } from "vue";
import { useMinioImages } from "@/composables/useMinioImages";
import type { TeamMemberRegistrationCard } from "../detailState";

export type ManageMemberRegistrationStatus = "attending" | "leave" | "unknown";
type FilterKey = "all" | "joined" | "leave" | "pending";

interface ManageRosterItem {
  userId: number;
  name: string;
  initial: string;
  avatarUrl: string;
  tone: string;
  jerseyNumber: string;
  isCurrentUser: boolean;
  status: ManageMemberRegistrationStatus;
}

const props = withDefaults(
  defineProps<{
    teamName: string;
    groups: {
      joined: TeamMemberRegistrationCard[];
      leave: TeamMemberRegistrationCard[];
      pending: TeamMemberRegistrationCard[];
    };
    disabled?: boolean;
    updatingUserId?: number | null;
  }>(),
  {
    disabled: false,
    updatingUserId: null,
  },
);

const emit = defineEmits<{
  (event: "changeStatus", payload: { userId: number; status: ManageMemberRegistrationStatus }): void;
}>();

const { minioImageSrc } = useMinioImages();
const activeFilter = ref<FilterKey>("all");
const failedAvatars = ref<Record<number, boolean>>({});

const STATUS_OPTIONS: readonly { value: ManageMemberRegistrationStatus; label: string }[] = [
  { value: "attending", label: "参加" },
  { value: "leave", label: "请假" },
  { value: "unknown", label: "未报" },
];

function toRosterItem(card: TeamMemberRegistrationCard, status: ManageMemberRegistrationStatus): ManageRosterItem {
  return {
    userId: card.userId,
    name: card.name,
    initial: Array.from(card.name.trim())[0] || "队",
    avatarUrl: card.avatarUrl,
    tone: card.tone,
    jerseyNumber: card.jerseyNumber,
    isCurrentUser: card.isCurrentUser,
    status,
  };
}

const allItems = computed<ManageRosterItem[]>(() => [
  ...props.groups.joined.map((item) => toRosterItem(item, "attending")),
  ...props.groups.leave.map((item) => toRosterItem(item, "leave")),
  ...props.groups.pending.map((item) => toRosterItem(item, "unknown")),
]);

const totalCount = computed(() => allItems.value.length);

const filters = computed(() => [
  { key: "all" as const, label: `全部 ${totalCount.value}` },
  { key: "joined" as const, label: `已报名 ${props.groups.joined.length}` },
  { key: "leave" as const, label: `请假 ${props.groups.leave.length}` },
  { key: "pending" as const, label: `未报名 ${props.groups.pending.length}` },
]);

const visibleItems = computed(() => {
  switch (activeFilter.value) {
    case "joined":
      return allItems.value.filter((item) => item.status === "attending");
    case "leave":
      return allItems.value.filter((item) => item.status === "leave");
    case "pending":
      return allItems.value.filter((item) => item.status === "unknown");
    default:
      return allItems.value;
  }
});

function handleAvatarError(userId: number) {
  failedAvatars.value = { ...failedAvatars.value, [userId]: true };
}

function handleTapOption(item: ManageRosterItem, nextStatus: ManageMemberRegistrationStatus) {
  if (props.disabled || props.updatingUserId != null) return;
  if (item.status === nextStatus) return;
  emit("changeStatus", { userId: item.userId, status: nextStatus });
}
</script>

<template>
  <view class="roster-card">
    <view class="roster-head">
      <view class="roster-head__left">
        <text class="roster-title">队员报名管理</text>
        <text class="roster-sub">
          {{ disabled ? "比赛已取消，不可修改报名状态" : "点选右侧状态即时生效，不受报名时间限制" }}
        </text>
      </view>
      <text v-if="teamName" class="roster-chip">{{ teamName }}</text>
    </view>

    <view class="roster-filters">
      <view
        v-for="tab in filters"
        :key="tab.key"
        :class="['roster-filter', activeFilter === tab.key ? 'roster-filter--active' : '']"
        hover-class="roster-tap--pressed"
        @tap="activeFilter = tab.key"
      >
        <text class="roster-filter__text">{{ tab.label }}</text>
      </view>
    </view>

    <view v-if="visibleItems.length > 0" class="roster-list">
      <view
        v-for="item in visibleItems"
        :key="item.userId"
        :class="['roster-row', updatingUserId === item.userId ? 'roster-row--busy' : '']"
      >
        <view class="roster-member">
          <image
            v-if="item.avatarUrl && !failedAvatars[item.userId]"
            class="roster-avatar"
            :src="minioImageSrc(item.avatarUrl)"
            mode="aspectFill"
            @error="handleAvatarError(item.userId)"
          />
          <view v-else class="roster-avatar roster-avatar--fallback" :style="{ background: item.tone }">
            <text class="roster-avatar__text">{{ item.initial }}</text>
          </view>

          <view class="roster-member__meta">
            <view class="roster-member__line">
              <text class="roster-member__name">{{ item.name }}</text>
              <text v-if="item.jerseyNumber" class="roster-member__num">#{{ item.jerseyNumber }}</text>
              <text v-if="item.isCurrentUser" class="roster-member__me">我</text>
            </view>
          </view>
        </view>

        <view class="roster-seg">
          <view
            v-for="opt in STATUS_OPTIONS"
            :key="opt.value"
            :class="[
              'roster-seg__btn',
              item.status === opt.value ? `roster-seg__btn--${opt.value}` : '',
              disabled || updatingUserId != null ? 'roster-seg__btn--disabled' : '',
            ]"
            hover-class="roster-tap--pressed"
            @tap="handleTapOption(item, opt.value)"
          >
            <text class="roster-seg__text">{{ opt.label }}</text>
          </view>
        </view>
      </view>
    </view>

    <view v-else class="roster-empty">
      <text class="roster-empty__text">当前分组暂无队员</text>
    </view>
  </view>
</template>

<style scoped>
.roster-card {
  background: #ffffff;
  border-radius: 32rpx;
  padding: 32rpx;
  box-shadow: 0 8rpx 32rpx rgba(31, 41, 88, 0.055);
  box-sizing: border-box;
}

.roster-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 20rpx;
}

.roster-head__left {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  min-width: 0;
}

.roster-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #111827;
}

.roster-sub {
  font-size: 22rpx;
  color: #65758b;
  line-height: 1.4;
}

.roster-chip {
  flex-shrink: 0;
  font-size: 22rpx;
  font-weight: 600;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  background: #e8f8ee;
  color: #137a3a;
  max-width: 220rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.roster-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-bottom: 20rpx;
}

.roster-filter {
  padding: 10rpx 20rpx;
  border-radius: 999rpx;
  background: #f4f6f9;
  color: #526174;
}

.roster-filter--active {
  background: #e8f8ee;
  color: #137a3a;
}

.roster-filter__text {
  font-size: 23rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.roster-list {
  display: flex;
  flex-direction: column;
}

.roster-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 18rpx 0;
  border-top: 2rpx solid #eef2f6;
}

.roster-row:first-child {
  border-top: 0;
  padding-top: 6rpx;
}

.roster-row--busy {
  opacity: 0.6;
}

.roster-member {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.roster-avatar {
  width: 64rpx;
  height: 64rpx;
  border-radius: 999rpx;
  flex-shrink: 0;
  background: #eef2f6;
}

.roster-avatar--fallback {
  display: flex;
  align-items: center;
  justify-content: center;
}

.roster-avatar__text {
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 700;
}

.roster-member__meta {
  flex: 1;
  min-width: 0;
}

.roster-member__line {
  display: flex;
  align-items: center;
  gap: 8rpx;
  min-width: 0;
}

.roster-member__name {
  font-size: 27rpx;
  font-weight: 600;
  color: #111827;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.roster-member__num {
  flex-shrink: 0;
  font-size: 20rpx;
  font-weight: 600;
  color: #65758b;
  font-variant-numeric: tabular-nums;
}

.roster-member__me {
  flex-shrink: 0;
  font-size: 19rpx;
  font-weight: 600;
  padding: 2rpx 10rpx;
  border-radius: 999rpx;
  background: #e8f8ee;
  color: #137a3a;
}

.roster-seg {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  padding: 4rpx;
  border-radius: 18rpx;
  background: #f1f5f9;
  gap: 4rpx;
}

.roster-seg__btn {
  min-width: 78rpx;
  height: 54rpx;
  padding: 0 12rpx;
  border-radius: 14rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748b;
  box-sizing: border-box;
}

.roster-seg__btn--attending {
  background: #16b954;
  color: #ffffff;
  box-shadow: 0 4rpx 12rpx rgba(22, 185, 84, 0.28);
}

.roster-seg__btn--leave {
  background: #fff3db;
  color: #805414;
}

.roster-seg__btn--unknown {
  background: #ffffff;
  color: #475569;
  box-shadow: 0 2rpx 8rpx rgba(15, 23, 42, 0.08);
}

.roster-seg__btn--disabled {
  opacity: 0.65;
}

.roster-seg__text {
  font-size: 23rpx;
  font-weight: 600;
  white-space: nowrap;
}

.roster-empty {
  padding: 36rpx 0 12rpx;
  text-align: center;
}

.roster-empty__text {
  font-size: 25rpx;
  color: #65758b;
}

.roster-tap--pressed {
  opacity: 0.78;
}
</style>
