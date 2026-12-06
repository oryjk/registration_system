<script setup lang="ts">
import { computed, ref } from "vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import MembershipCrown from "@/components/ui/MembershipCrown.vue";
import type { AvatarItem } from "@/components/ui/avatarTypes";
import { useMinioImages } from "@/composables/useMinioImages";
import type { AppMatchPublicationMode } from "@/types/match";
import type { MatchTeamProgressItem } from "@/types/viewModels";
import { buildRegistrationProgress, type TeamMemberRegistrationCard } from "../detailState";
import { sliceInlineRoster, toRosterAvatarItem } from "../detailRedesignState";
import type { RosterTabKey } from "./MatchRosterSheet.vue";

const { minioImageSrc } = useMinioImages();

const props = defineProps<{
  publicationMode?: AppMatchPublicationMode | null;
  homeTeamLabel: string;
  myTeamLabel?: string;
  selectedGroupId?: string;
  isPickupMatch: boolean;
  isVenueMatch: boolean;
  registrationClosed: boolean;
  currentStatus: string;
  myRegistrationCount: number;
  myRegistrationPaid: boolean;
  pendingPaymentFeeLabel?: string;
  countdownText: string;
  joinedCount: number;
  requiredPlayers: number;
  maxPlayers: number;
  participantPreview: AvatarItem[];
  teamProgress: MatchTeamProgressItem[];
  teamMemberGroups: {
    joined: TeamMemberRegistrationCard[];
    leave: TeamMemberRegistrationCard[];
    pending: TeamMemberRegistrationCard[];
  };
}>();

const emit = defineEmits<{
  (event: "avatarSelect", avatar: AvatarItem): void;
  (event: "openRoster", payload: { tab: RosterTabKey; title: string; hasTeamTabs: boolean; simpleList?: AvatarItem[] }): void;
}>();

const inlineTab = ref<RosterTabKey>("joined");
const failedImages = ref<Record<string, boolean>>({});

const hasTeamRoster = computed(
  () =>
    props.teamMemberGroups.joined.length +
      props.teamMemberGroups.leave.length +
      props.teamMemberGroups.pending.length >
    0,
);

const isOfflineConfirmed = computed(() => props.publicationMode === "offline_confirmed");

const myTeamGroupStatus = computed<"joined" | "leave" | "pending">(() => {
  if (props.currentStatus === "参加") return "joined";
  if (props.currentStatus === "请假") return "leave";
  return "pending";
});

/** 状态提示条：pending 时不显示冗余“你尚未表态”提示条，仅展示待支付 / 已完赛 / 已报名 / 请假。 */
const statusBanner = computed(() => {
  if (props.pendingPaymentFeeLabel) {
    return {
      tone: "pay" as const,
      icon: "credit-card" as const,
      title: `已报 ${props.myRegistrationCount} 人 · 报名费待支付 ${props.pendingPaymentFeeLabel}`,
      sub: "请在开赛前完成支付以锁定名额",
      right: "",
    };
  }
  if (props.registrationClosed) {
    return {
      tone: "closed" as const,
      icon: "flag" as const,
      title: "本场比赛报名已结束",
      sub: "",
      right: "",
    };
  }
  if (myTeamGroupStatus.value === "joined") {
    const detail = props.isPickupMatch
      ? `（${props.myRegistrationCount}人${props.myRegistrationPaid ? " · 已支付" : ""}）`
      : ` · ${props.myTeamLabel || props.homeTeamLabel}`;
    return {
      tone: "joined" as const,
      icon: "check" as const,
      title: `你已报名${detail}`,
      sub: "",
      right: props.countdownText && props.countdownText !== "报名进行中" ? props.countdownText : "",
    };
  }
  if (myTeamGroupStatus.value === "leave") {
    return {
      tone: "leave" as const,
      icon: "clock" as const,
      title: "你当前状态为「请假」，随时可在下方改为报名",
      sub: "",
      right: "",
    };
  }
  return null;
});

const activeInlineList = computed<AvatarItem[]>(() => {
  const source =
    inlineTab.value === "joined"
      ? props.teamMemberGroups.joined
      : inlineTab.value === "leave"
        ? props.teamMemberGroups.leave
        : props.teamMemberGroups.pending;
  return source.map(toRosterAvatarItem);
});

const inlineSlice = computed(() => sliceInlineRoster(activeInlineList.value));

interface ProgressCardItem {
  id: string;
  title: string;
  joined: number;
  min: number;
  max: number;
  avatars: AvatarItem[];
  showInlineRoster: boolean;
}

const progressBlocks = computed<ProgressCardItem[]>(() => {
  if (props.isPickupMatch) {
    return [
      {
        id: "pickup",
        title: "散人组局",
        joined: props.joinedCount,
        min: props.requiredPlayers,
        max: props.maxPlayers,
        avatars: props.participantPreview,
        showInlineRoster: false,
      },
    ];
  }
  if (props.teamProgress.length > 0) {
    return props.teamProgress.map((item, idx) => ({
      id: item.id,
      title: `${item.label}${idx === 0 ? "（主队）" : "（客队）"}`,
      joined: item.attending,
      min: item.required ?? 0,
      max: item.max ?? 0,
      avatars: item.avatars ?? [],
      // 仅对当前用户所属报名组展示内联 3 态 5 列网格；对方展示头像条。
      showInlineRoster:
        hasTeamRoster.value &&
        (props.selectedGroupId ? item.id === props.selectedGroupId : idx === 0),
    }));
  }
  return [
    {
      id: "home",
      title: props.homeTeamLabel || "本队",
      joined: props.joinedCount,
      min: props.requiredPlayers,
      max: props.maxPlayers,
      avatars: props.participantPreview,
      showInlineRoster: hasTeamRoster.value,
    },
  ];
});

function blockMetrics(block: ProgressCardItem) {
  const target = Math.max(block.min || 0, 0);
  const max = Math.max(block.max || 0, target, block.joined, 1);
  const ready = target > 0 ? block.joined >= target : block.joined > 0;
  const progress = buildRegistrationProgress(block.joined, target, max);
  return {
    target,
    max: block.max > 0 ? block.max : 0,
    ready,
    shortfall: Math.max(target - block.joined, 0),
    baseWidth: progress.baseWidth,
    extraWidth: progress.extraWidth,
    splitLeft: progress.splitLeft,
    hasThreshold: target > 0 && (block.max <= 0 || target < block.max),
  };
}

function imageKey(item: AvatarItem) {
  return `${item.id}:${item.avatarUrl || ""}`;
}

function openTeamRosterSheet(tab: RosterTabKey = inlineTab.value) {
  if (hasTeamRoster.value && !props.isPickupMatch) {
    emit("openRoster", {
      tab,
      title: `${props.myTeamLabel || props.homeTeamLabel} · 参赛名单`,
      hasTeamTabs: true,
    });
    return;
  }
  emit("openRoster", {
    tab: "joined",
    title: props.isPickupMatch ? "已报名球友名单" : "参赛名单",
    hasTeamTabs: false,
    simpleList: props.participantPreview,
  });
}

function openSimpleBlockRoster(block: ProgressCardItem) {
  emit("openRoster", {
    tab: "joined",
    title: `${block.title} · 已报名`,
    hasTeamTabs: false,
    simpleList: block.avatars,
  });
}
</script>

<template>
  <view class="signup-tab">
    <!-- 状态提示条（仅在待支付/已完赛/已报名/请假时显示；未表态不展示冗余提示） -->
    <view v-if="statusBanner" :class="['state-banner', `state-banner--${statusBanner.tone}`]">
      <view class="state-banner__left">
        <AppIcon
          :name="statusBanner.icon"
          size="30rpx"
          :color="statusBanner.tone === 'joined' ? '#137a3a' : statusBanner.tone === 'pay' || statusBanner.tone === 'leave' ? '#9a5b08' : '#475569'"
        />
        <view class="state-banner__copy">
          <text class="state-banner__title">{{ statusBanner.title }}</text>
          <text v-if="statusBanner.sub" class="state-banner__sub">{{ statusBanner.sub }}</text>
        </view>
      </view>
      <text v-if="statusBanner.right" class="state-banner__right">{{ statusBanner.right }}</text>
    </view>

    <!-- 场馆组局对阵两边插槽（复用 MatchVenueSides） -->
    <slot name="venue-sides" />

    <!-- 报名进度主卡 -->
    <view class="detail-card">
      <view class="detail-card__head">
        <view class="detail-card__title-group">
          <text class="detail-card__title">{{ isOfflineConfirmed ? "本队报名进度" : "报名进度" }}</text>
          <text v-if="isOfflineConfirmed" class="status-chip status-chip--muted">对手线下统计</text>
        </view>
        <view
          class="detail-card__link"
          hover-class="detail-card__link--pressed"
          @tap="openTeamRosterSheet('joined')"
        >
          <text>{{ isPickupMatch ? "查看全部" : "全部名单" }}</text>
          <AppIcon name="chevron-right" size="24rpx" color="#119844" />
        </view>
      </view>

      <view
        v-for="block in progressBlocks"
        :key="block.id"
        class="progress-block"
      >
        <view class="progress-top">
          <view class="progress-team">
            <text class="progress-team__name">{{ block.title }}</text>
            <text
              v-if="blockMetrics(block).target > 0"
              :class="['status-chip', blockMetrics(block).ready ? 'status-chip--green' : 'status-chip--warn']"
            >
              {{ blockMetrics(block).ready ? "已成行" : `差 ${blockMetrics(block).shortfall} 人成行` }}
            </text>
          </view>
          <view class="progress-count">
            <text class="progress-count__num">{{ block.joined }}</text>
            <text class="progress-count__max">{{ blockMetrics(block).max > 0 ? ` / ${blockMetrics(block).max}人` : " 人" }}</text>
          </view>
        </view>

        <!-- 三段语义进度条：未达门槛黄 / 达标绿 / 超出门槛深蓝 + 成行门槛白线 -->
        <view class="progress-track">
          <view
            :class="[
              'progress-fill',
              blockMetrics(block).ready ? 'progress-fill--ready' : 'progress-fill--pending',
            ]"
            :style="{ width: blockMetrics(block).baseWidth }"
          />
          <view
            v-if="blockMetrics(block).ready && blockMetrics(block).extraWidth !== '0%'"
            class="progress-fill progress-fill--extra"
            :style="{ width: blockMetrics(block).extraWidth, left: blockMetrics(block).baseWidth }"
          />
          <view
            v-if="blockMetrics(block).hasThreshold"
            class="progress-threshold"
            :style="{ left: blockMetrics(block).splitLeft }"
          />
        </view>

        <view class="progress-meta">
          <text>{{ blockMetrics(block).target > 0 ? `成行门槛 ${blockMetrics(block).target} 人` : "自由报名" }}</text>
          <text>{{ blockMetrics(block).max > 0 ? `上限 ${blockMetrics(block).max} 人` : "人数不限" }}</text>
        </view>

        <!-- 本队 3 态切换胶囊 + 5 列内联头像与姓名网格（免弹窗首屏可见） -->
        <template v-if="block.showInlineRoster">
          <view class="roster-pills">
            <view
              :class="['roster-pill', 'roster-pill--joined', inlineTab === 'joined' ? 'roster-pill--active' : '']"
              hover-class="roster-pill--pressed"
              @tap="inlineTab = 'joined'"
            >
              <text class="roster-pill__label">已报名</text>
              <text class="roster-pill__num">{{ teamMemberGroups.joined.length }}</text>
            </view>
            <view
              :class="['roster-pill', 'roster-pill--leave', inlineTab === 'leave' ? 'roster-pill--active' : '']"
              hover-class="roster-pill--pressed"
              @tap="inlineTab = 'leave'"
            >
              <text class="roster-pill__label">请假</text>
              <text class="roster-pill__num">{{ teamMemberGroups.leave.length }}</text>
            </view>
            <view
              :class="['roster-pill', 'roster-pill--pending', inlineTab === 'pending' ? 'roster-pill--active' : '']"
              hover-class="roster-pill--pressed"
              @tap="inlineTab = 'pending'"
            >
              <text class="roster-pill__label">未报名</text>
              <text class="roster-pill__num">{{ teamMemberGroups.pending.length }}</text>
            </view>
          </view>

          <view v-if="inlineSlice.visible.length" class="inline-roster-grid">
            <view
              v-for="item in inlineSlice.visible"
              :key="`${inlineTab}-${item.id}`"
              class="inline-roster-cell"
              hover-class="inline-roster-cell--pressed"
              @tap="emit('avatarSelect', item)"
            >
              <view class="inline-avatar-wrap">
                <view v-if="item.isPaidMember" class="inline-avatar-crown">
                  <MembershipCrown width="40rpx" height="22rpx" />
                </view>
                <view
                  :class="['inline-avatar-circle', item.isPaidMember ? 'inline-avatar-circle--vip' : '']"
                  :style="{ backgroundColor: item.tone || '#2563eb' }"
                >
                  <image
                    v-if="item.avatarUrl && !failedImages[imageKey(item)]"
                    class="inline-avatar-img"
                    :src="minioImageSrc(item.avatarUrl)"
                    mode="aspectFill"
                    @error="minioImageSrc(item.avatarUrl) && (failedImages[imageKey(item)] = true)"
                  />
                  <text v-else class="inline-avatar-initial">{{ Array.from(item.name.trim())[0] || "?" }}</text>
                </view>
              </view>
              <text class="inline-roster-cell__name">{{ item.name }}</text>
            </view>

            <view
              v-if="inlineSlice.overflowCount > 0"
              class="inline-roster-cell"
              hover-class="inline-roster-cell--pressed"
              @tap="openTeamRosterSheet(inlineTab)"
            >
              <view class="inline-roster-more">
                <text>+{{ inlineSlice.overflowCount }}</text>
              </view>
              <text class="inline-roster-cell__name">全部</text>
            </view>
          </view>
          <view v-else class="inline-roster-empty">
            <text>{{ inlineTab === "joined" ? "还没有队员报名" : inlineTab === "leave" ? "暂无请假队员" : "所有队员都已表态" }}</text>
          </view>
        </template>

        <!-- 客队 / 散人约球：紧凑叠放头像条 + 查看全部 -->
        <view v-else class="avatar-strip-wrap">
          <scroll-view v-if="block.avatars.length" scroll-x :show-scrollbar="false" class="avatar-strip-scroll">
            <view class="avatar-strip">
              <view
                v-for="item in block.avatars"
                :key="item.id"
                class="strip-item"
                hover-class="strip-item--pressed"
                @tap="emit('avatarSelect', item)"
              >
                <view v-if="item.isPaidMember" class="strip-crown">
                  <MembershipCrown width="36rpx" height="20rpx" />
                </view>
                <view
                  :class="['strip-circle', item.isPaidMember ? 'strip-circle--vip' : '']"
                  :style="{ backgroundColor: item.tone || '#2563eb' }"
                >
                  <image
                    v-if="item.avatarUrl && !failedImages[imageKey(item)]"
                    class="inline-avatar-img"
                    :src="minioImageSrc(item.avatarUrl)"
                    mode="aspectFill"
                    @error="minioImageSrc(item.avatarUrl) && (failedImages[imageKey(item)] = true)"
                  />
                  <text v-else class="strip-initial">{{ Array.from(item.name.trim())[0] || "?" }}</text>
                </view>
              </view>
            </view>
          </scroll-view>
          <text v-else class="avatar-strip-empty">暂无已报名球员</text>

          <view
            v-if="block.avatars.length"
            class="avatar-strip-more"
            hover-class="avatar-strip-more--pressed"
            @tap="openSimpleBlockRoster(block)"
          >
            <AppIcon name="chevron-right" size="28rpx" color="#64748b" />
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped>
.signup-tab {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.state-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 22rpx 28rpx;
  border-radius: 26rpx;
  box-sizing: border-box;
}

.state-banner--joined {
  background: #e8f8ee;
  color: #137a3a;
}

.state-banner--leave {
  background: #fff6e0;
  color: #9a5b08;
}

.state-banner--closed {
  background: #ffffff;
  color: #334155;
  box-shadow: 0 8rpx 28rpx rgba(31, 41, 88, 0.055);
}

.state-banner--pay {
  background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
  border: 2rpx solid #fde68a;
  color: #92400e;
}

.state-banner__left {
  display: flex;
  align-items: center;
  gap: 14rpx;
  flex: 1;
  min-width: 0;
}

.state-banner__copy {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  min-width: 0;
}

.state-banner__title {
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1.35;
}

.state-banner__sub {
  font-size: 22rpx;
  opacity: 0.85;
}

.state-banner__right {
  font-size: 22rpx;
  font-weight: 500;
  opacity: 0.85;
  flex-shrink: 0;
}

.detail-card {
  background: #ffffff;
  border-radius: 32rpx;
  padding: 32rpx;
  box-shadow: 0 8rpx 32rpx rgba(31, 41, 88, 0.055);
  box-sizing: border-box;
}

.detail-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 24rpx;
}

.detail-card__title-group {
  display: flex;
  align-items: center;
  gap: 14rpx;
  min-width: 0;
}

.detail-card__title {
  font-size: 32rpx;
  font-weight: 700;
  color: #111827;
}

.detail-card__link {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;
  color: #119844;
  font-size: 26rpx;
  font-weight: 600;
  flex-shrink: 0;
}

.detail-card__link--pressed {
  opacity: 0.72;
}

.status-chip {
  font-size: 22rpx;
  font-weight: 600;
  padding: 4rpx 16rpx;
  border-radius: 999rpx;
  white-space: nowrap;
}

.status-chip--green {
  background: #e8f8ee;
  color: #137a3a;
}

.status-chip--warn {
  background: #fff6e0;
  color: #9a5b08;
}

.status-chip--muted {
  background: #f1f5f9;
  color: #475569;
}

.progress-block + .progress-block {
  margin-top: 32rpx;
  padding-top: 32rpx;
  border-top: 2rpx solid #eef1f6;
}

.progress-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 16rpx;
}

.progress-team {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12rpx;
  min-width: 0;
}

.progress-team__name {
  font-size: 28rpx;
  font-weight: 700;
  color: #111827;
}

.progress-count {
  display: inline-flex;
  align-items: baseline;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}

.progress-count__num {
  font-size: 36rpx;
  font-weight: 700;
  color: #111827;
}

.progress-count__max {
  font-size: 25rpx;
  font-weight: 600;
  color: #64748b;
}

.progress-track {
  position: relative;
  height: 16rpx;
  border-radius: 999rpx;
  background: #edf1f7;
  overflow: hidden;
  margin-bottom: 14rpx;
}

.progress-fill {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  transition: width 220ms cubic-bezier(0.33, 0, 0.2, 1);
}

.progress-fill--ready {
  background: linear-gradient(135deg, #1ec95c 0%, #13a94b 100%);
  border-radius: 999rpx 0 0 999rpx;
}

.progress-fill--pending {
  background: linear-gradient(90deg, #f59e0b 0%, #facc15 100%);
  border-radius: 999rpx;
}

.progress-fill--extra {
  background: #0f294a;
  border-radius: 0 999rpx 999rpx 0;
}

.progress-threshold {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 4rpx;
  background: rgba(255, 255, 255, 0.92);
  z-index: 2;
}

.progress-meta {
  display: flex;
  justify-content: space-between;
  font-size: 22rpx;
  color: #94a3b8;
  margin-bottom: 20rpx;
}

.roster-pills {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16rpx;
}

.roster-pill {
  border: 3rpx solid transparent;
  border-radius: 20rpx;
  padding: 16rpx 10rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  background: #f8fafc;
  color: #475569;
  box-sizing: border-box;
}

.roster-pill--pressed {
  opacity: 0.8;
}

.roster-pill__label {
  font-size: 24rpx;
  font-weight: 600;
}

.roster-pill__num {
  font-size: 28rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.roster-pill--joined.roster-pill--active {
  background: #e8f8ee;
  border-color: #16b954;
  color: #137a3a;
}

.roster-pill--leave.roster-pill--active {
  background: #fff6e0;
  border-color: #f59e0b;
  color: #9a5b08;
}

.roster-pill--pending.roster-pill--active {
  background: #eef2f6;
  border-color: #94a3b8;
  color: #1e293b;
}

.inline-roster-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 26rpx 8rpx;
  margin-top: 28rpx;
  padding-top: 24rpx;
  border-top: 2rpx solid #eef1f6;
}

.inline-roster-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  padding-top: 12rpx;
  min-width: 0;
}

.inline-roster-cell--pressed {
  opacity: 0.75;
}

.inline-avatar-wrap {
  position: relative;
  width: 80rpx;
  height: 80rpx;
}

.inline-avatar-crown {
  position: absolute;
  top: -14rpx;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  pointer-events: none;
}

.inline-avatar-circle {
  width: 80rpx;
  height: 80rpx;
  border-radius: 999rpx;
  border: 4rpx solid #ffffff;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4rpx 12rpx rgba(15, 23, 42, 0.12);
  box-sizing: border-box;
}

.inline-avatar-circle--vip {
  border-color: #f5b942;
}

.inline-avatar-img {
  width: 100%;
  height: 100%;
}

.inline-avatar-initial {
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 700;
}

.inline-roster-cell__name {
  max-width: 100%;
  font-size: 22rpx;
  font-weight: 600;
  color: #334155;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.inline-roster-more {
  width: 80rpx;
  height: 80rpx;
  border-radius: 999rpx;
  background: #f1f5f9;
  border: 3rpx dashed #cbd5e1;
  color: #475569;
  font-size: 24rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.inline-roster-empty {
  text-align: center;
  color: #94a3b8;
  padding: 36rpx 0 12rpx;
  font-size: 25rpx;
}

.avatar-strip-wrap {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.avatar-strip-scroll {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
}

.avatar-strip {
  display: inline-flex;
  align-items: center;
  padding: 18rpx 8rpx 4rpx 4rpx;
}

.strip-item {
  position: relative;
  flex-shrink: 0;
  margin-left: -16rpx;
}

.strip-item:first-child {
  margin-left: 0;
}

.strip-item--pressed {
  opacity: 0.78;
}

.strip-crown {
  position: absolute;
  top: -12rpx;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  pointer-events: none;
}

.strip-circle {
  width: 74rpx;
  height: 74rpx;
  border-radius: 999rpx;
  border: 4rpx solid #ffffff;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4rpx 12rpx rgba(15, 23, 42, 0.12);
  box-sizing: border-box;
}

.strip-circle--vip {
  border-color: #f5b942;
}

.strip-initial {
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 700;
}

.avatar-strip-empty {
  font-size: 25rpx;
  color: #94a3b8;
}

.avatar-strip-more {
  flex-shrink: 0;
  width: 64rpx;
  height: 64rpx;
  border-radius: 999rpx;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar-strip-more--pressed {
  background: #e2e8f0;
}
</style>
