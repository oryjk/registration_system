<script setup lang="ts">
import { computed } from "vue";
import AppIcon from "@/components/ui/AppIcon.vue";

const props = defineProps<{
  registrationClosed: boolean;
  isGuestMode: boolean;
  needsTeamToRegister: boolean;
  isPickupMatch: boolean;
  hasTeamRoster: boolean;
  currentStatus: string;
  myTeamLabel?: string;
  homeTeamLabel?: string;
  countdownText?: string;
  myRegistrationCount: number;
  myRegistrationPaid: boolean;
  pendingPaymentFeeLabel?: string;
  canSubmitIndividualRegistration: boolean;
  submittingStatus: boolean;
  submittingPayment: boolean;
  hasRecordedScore: boolean;
}>();

const emit = defineEmits<{
  (event: "openPoster"): void;
  (event: "payRegistration"): void;
  (event: "selectIndividualSignup"): void;
  (event: "cancelPickup"): void;
  (event: "joinTeamMatch"): void;
  (event: "leaveTeamMatch"): void;
  (event: "switchToLeave"): void;
}>();

const busy = computed(() => props.submittingStatus || props.submittingPayment);
const hasPendingPay = computed(() => !!props.pendingPaymentFeeLabel);
const isJoined = computed(() => props.currentStatus === "参加");
const isLeave = computed(() => props.currentStatus === "请假");

/** 底部一体化联动状态条：紧贴操作按钮上方，切任意 Tab 常驻可见；未报名/游客态不占位。 */
const dockStatus = computed(() => {
  if (props.pendingPaymentFeeLabel) {
    return {
      tone: "pay" as const,
      icon: "credit-card" as const,
      title: `已报 ${props.myRegistrationCount} 人 · 待支付 ${props.pendingPaymentFeeLabel}`,
      right: "支付锁名额",
    };
  }
  if (props.registrationClosed) {
    return {
      tone: "closed" as const,
      icon: "flag" as const,
      title: isJoined.value ? "本场报名已结束 · 你已参加" : "本场比赛报名已结束",
      right: "",
    };
  }
  if (isJoined.value) {
    const teamName = (props.myTeamLabel || props.homeTeamLabel || "").trim();
    const detail = props.isPickupMatch
      ? `（${props.myRegistrationCount}人）`
      : teamName
        ? ` · ${teamName}`
        : "";
    const right = props.isPickupMatch && props.myRegistrationPaid
      ? "已支付"
      : props.countdownText && props.countdownText !== "报名进行中"
        ? props.countdownText
        : "已锁定名额";
    return {
      tone: "joined" as const,
      icon: "check" as const,
      title: `你已报名${detail}`,
      right,
    };
  }
  if (isLeave.value) {
    return {
      tone: "leave" as const,
      icon: "clock" as const,
      title: "你已请假 · 可随时改为报名",
      right: props.countdownText && props.countdownText !== "报名进行中" ? props.countdownText : "",
    };
  }
  return null;
});
</script>

<template>
  <view :class="['sticky-dock', dockStatus ? 'sticky-dock--with-ribbon' : '']">
    <!-- 紧凑高对比一体化状态条（状态切换时平滑滑入，切任意 Tab 始终可见） -->
    <view
      v-if="dockStatus"
      :key="dockStatus.tone"
      :class="['dock-ribbon', `dock-ribbon--${dockStatus.tone}`]"
    >
      <view class="dock-ribbon__left">
        <view class="dock-ribbon__badge">
          <AppIcon :name="dockStatus.icon" size="24rpx" tone="inverse" />
        </view>
        <text class="dock-ribbon__title">{{ dockStatus.title }}</text>
      </view>
      <text v-if="dockStatus.right" class="dock-ribbon__right">{{ dockStatus.right }}</text>
    </view>

    <view class="sticky-bar">
    <!-- 独立微信卡片分享按钮 -->
    <button
      class="bar-icon-btn bar-icon-btn--share"
      open-type="share"
      hover-class="bar-btn--pressed"
    >
      <AppIcon name="share-2" size="30rpx" />
      <text class="bar-icon-btn__label">分享</text>
    </button>

    <!-- 独立海报预览按钮（已完赛合并为主按钮“生成战报海报”，其余状态常驻独立入口） -->
    <button
      v-if="hasPendingPay || !registrationClosed"
      class="bar-icon-btn bar-icon-btn--poster"
      hover-class="bar-btn--pressed"
      @tap="emit('openPoster')"
    >
      <AppIcon name="image" size="30rpx" />
      <text class="bar-icon-btn__label bar-icon-btn__label--poster">海报</text>
    </button>

    <!-- 1. 待支付状态（优先于报名关闭） -->
    <template v-if="hasPendingPay">
      <button
        v-if="isPickupMatch && !registrationClosed"
        class="bar-secondary-btn"
        hover-class="bar-btn--pressed"
        :disabled="busy"
        @tap="emit('selectIndividualSignup')"
      >
        改人数
      </button>
      <button
        class="bar-primary-btn bar-primary-btn--pay"
        hover-class="bar-btn--pressed"
        :disabled="busy"
        @tap="emit('payRegistration')"
      >
        <text>{{ submittingPayment ? "支付中…" : `去支付 ${pendingPaymentFeeLabel}` }}</text>
      </button>
    </template>

    <!-- 2. 已结束 / 已截止 -->
    <template v-else-if="registrationClosed">
      <button
        class="bar-primary-btn bar-primary-btn--report"
        hover-class="bar-btn--pressed"
        @tap="emit('openPoster')"
      >
        <AppIcon name="image" size="30rpx" tone="inverse" />
        <text>{{ hasRecordedScore ? "生成战报海报" : "生成比赛海报" }}</text>
      </button>
    </template>

    <!-- 3. 游客态 / 需先加入球队 -->
    <template v-else-if="isGuestMode || needsTeamToRegister">
      <button
        class="bar-primary-btn bar-primary-btn--pulse"
        hover-class="bar-btn--pressed"
        :disabled="busy"
        @tap="emit('selectIndividualSignup')"
      >
        <text>{{ isGuestMode ? "登录后报名" : "加入球队后可报名" }}</text>
      </button>
    </template>

    <!-- 4. 散人约球 / 场馆散人边（人数选择面板模式） -->
    <template v-else-if="isPickupMatch">
      <template v-if="isJoined && myRegistrationPaid">
        <button class="bar-primary-btn bar-primary-btn--joined" disabled>
          <text>✓ 已报{{ myRegistrationCount }}人 · 已支付</text>
        </button>
      </template>
      <template v-else-if="isJoined">
        <button
          class="bar-secondary-btn"
          hover-class="bar-btn--pressed"
          :disabled="busy"
          @tap="emit('cancelPickup')"
        >
          取消
        </button>
        <button
          class="bar-primary-btn"
          hover-class="bar-btn--pressed"
          :disabled="busy"
          @tap="emit('selectIndividualSignup')"
        >
          <text>{{ submittingStatus ? "处理中…" : `修改人数(${myRegistrationCount}人)` }}</text>
        </button>
      </template>
      <template v-else>
        <button
          :class="[
            'bar-primary-btn',
            canSubmitIndividualRegistration ? 'bar-primary-btn--pulse' : 'bar-primary-btn--muted',
          ]"
          hover-class="bar-btn--pressed"
          :disabled="busy || !canSubmitIndividualRegistration"
          @tap="emit('selectIndividualSignup')"
        >
          <text>{{ !canSubmitIndividualRegistration ? "报名已满" : submittingStatus ? "提交中…" : "立即报名" }}</text>
        </button>
      </template>
    </template>

    <!-- 5. 球队成员三态报名（待表态 / 已报名 / 请假） -->
    <template v-else-if="hasTeamRoster">
      <template v-if="isJoined">
        <button
          class="bar-primary-btn bar-primary-btn--leave"
          hover-class="bar-btn--pressed"
          :disabled="busy"
          @tap="emit('switchToLeave')"
        >
          <text>{{ submittingStatus ? "处理中…" : "改为请假" }}</text>
        </button>
      </template>
      <template v-else-if="isLeave">
        <button
          :class="[
            'bar-primary-btn',
            canSubmitIndividualRegistration ? '' : 'bar-primary-btn--muted',
          ]"
          hover-class="bar-btn--pressed"
          :disabled="busy || !canSubmitIndividualRegistration"
          @tap="emit('joinTeamMatch')"
        >
          <text>{{ !canSubmitIndividualRegistration ? "报名已满" : submittingStatus ? "提交中…" : "改为报名" }}</text>
        </button>
      </template>
      <template v-else>
        <button
          class="bar-secondary-btn"
          hover-class="bar-btn--pressed"
          :disabled="busy"
          @tap="emit('leaveTeamMatch')"
        >
          请假
        </button>
        <button
          :class="[
            'bar-primary-btn',
            canSubmitIndividualRegistration ? 'bar-primary-btn--pulse' : 'bar-primary-btn--muted',
          ]"
          hover-class="bar-btn--pressed"
          :disabled="busy || !canSubmitIndividualRegistration"
          @tap="emit('joinTeamMatch')"
        >
          <text>{{ !canSubmitIndividualRegistration ? "报名已满" : submittingStatus ? "提交中…" : "立即报名" }}</text>
        </button>
      </template>
    </template>

    <!-- 6. 非球队名册的开放个人报名 -->
    <template v-else>
      <button
        v-if="isJoined"
        class="bar-primary-btn bar-primary-btn--leave"
        hover-class="bar-btn--pressed"
        :disabled="busy"
        @tap="emit('selectIndividualSignup')"
      >
        <text>{{ submittingStatus ? "处理中…" : "取消报名" }}</text>
      </button>
      <button
        v-else
        :class="[
          'bar-primary-btn',
          canSubmitIndividualRegistration ? 'bar-primary-btn--pulse' : 'bar-primary-btn--muted',
        ]"
        hover-class="bar-btn--pressed"
        :disabled="busy || !canSubmitIndividualRegistration"
        @tap="emit('selectIndividualSignup')"
      >
        <text>{{ !canSubmitIndividualRegistration ? "报名已满" : submittingStatus ? "提交中…" : "立即报名" }}</text>
      </button>
    </template>
    </view>
  </view>
</template>

<style scoped>
.sticky-dock {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 40;
  background: rgba(255, 255, 255, 0.98);
  border-top: 2rpx solid #eef1f6;
  box-shadow: 0 -10rpx 42rpx rgba(15, 23, 42, 0.09);
  box-sizing: border-box;
}

.sticky-dock--with-ribbon {
  border-top: 0;
  border-radius: 26rpx 26rpx 0 0;
  overflow: hidden;
  box-shadow: 0 -12rpx 46rpx rgba(15, 23, 42, 0.14);
}

.dock-ribbon {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  min-height: 64rpx;
  padding: 12rpx 26rpx;
  color: #ffffff;
  box-sizing: border-box;
  animation: dockRibbonSlideIn 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.dock-ribbon--joined {
  background: linear-gradient(135deg, #16b954 0%, #0e9442 100%);
}

.dock-ribbon--leave {
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
}

.dock-ribbon--pay {
  background: linear-gradient(135deg, #f97316 0%, #ea580c 100%);
}

.dock-ribbon--closed {
  background: linear-gradient(135deg, #334155 0%, #1e293b 100%);
}

.dock-ribbon__left {
  display: flex;
  align-items: center;
  gap: 12rpx;
  flex: 1;
  min-width: 0;
}

.dock-ribbon__badge {
  width: 36rpx;
  height: 36rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.24);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.dock-ribbon__title {
  font-size: 25rpx;
  font-weight: 700;
  color: #ffffff;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dock-ribbon__right {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: rgba(0, 0, 0, 0.18);
  color: rgba(255, 255, 255, 0.96);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.35;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

@keyframes dockRibbonSlideIn {
  from {
    opacity: 0;
    transform: translateY(10rpx);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.sticky-bar {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 18rpx 24rpx calc(22rpx + env(safe-area-inset-bottom, 0px));
  background: rgba(255, 255, 255, 0.98);
  box-sizing: border-box;
}

.bar-icon-btn {
  width: 92rpx;
  height: 88rpx;
  border-radius: 24rpx;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  flex-shrink: 0;
  line-height: 1.1;
  box-sizing: border-box;
}

.bar-icon-btn::after {
  border: 0;
}

.bar-icon-btn--share {
  border: 2rpx solid #dde3ee;
  background: #f8fafc;
}

.bar-icon-btn--poster {
  border: 2rpx solid rgba(91, 108, 249, 0.28);
  background: #eef0ff;
}

.bar-icon-btn__label {
  font-size: 20rpx;
  font-weight: 600;
  color: #334155;
}

.bar-icon-btn__label--poster {
  font-weight: 700;
  color: #3b4be0;
}

.bar-secondary-btn {
  height: 88rpx;
  padding: 0 26rpx;
  margin: 0;
  border-radius: 24rpx;
  border: 2rpx solid #dde3ee;
  background: #ffffff;
  color: #334155;
  font-size: 26rpx;
  font-weight: 600;
  line-height: 84rpx;
  flex-shrink: 0;
  white-space: nowrap;
  box-sizing: border-box;
}

.bar-secondary-btn::after {
  border: 0;
}

.bar-primary-btn {
  flex: 1;
  min-width: 0;
  height: 88rpx;
  margin: 0;
  padding: 0 24rpx;
  border-radius: 24rpx;
  border: 0;
  background: linear-gradient(135deg, #1ec95c 0%, #13a94b 100%);
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 700;
  line-height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  box-shadow: 0 8rpx 28rpx rgba(22, 185, 84, 0.36);
  box-sizing: border-box;
}

.bar-primary-btn::after {
  border: 0;
}

.bar-primary-btn--leave {
  background: #fffbeb;
  color: #92400e;
  box-shadow: none;
  border: 2rpx solid #fcd34d;
  line-height: 84rpx;
}

.bar-primary-btn--pay {
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  box-shadow: 0 8rpx 28rpx rgba(217, 119, 6, 0.3);
}

.bar-primary-btn--report {
  background: linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%);
  box-shadow: 0 8rpx 28rpx rgba(124, 58, 237, 0.28);
}

.bar-primary-btn--joined {
  background: #e8f8ee;
  color: #137a3a;
  box-shadow: none;
  border: 2rpx solid rgba(22, 185, 84, 0.28);
  line-height: 84rpx;
}

.bar-primary-btn--muted {
  background: #cbd5e1;
  color: #475569;
  box-shadow: none;
}

/* 脉冲光晕 + 斜向扫光（禁止 transform: scale 动效） */
.bar-primary-btn--pulse {
  position: relative;
  overflow: hidden;
  animation: matchCtaPulse 1.5s ease-in-out infinite;
}

.bar-primary-btn--pulse::before {
  content: "";
  position: absolute;
  top: -20%;
  left: -65%;
  width: 48%;
  height: 140%;
  background: linear-gradient(
    105deg,
    rgba(255, 255, 255, 0) 0%,
    rgba(255, 255, 255, 0.44) 50%,
    rgba(255, 255, 255, 0) 100%
  );
  transform: skewX(-18deg);
  animation: matchCtaShimmer 1.5s ease-in-out infinite;
  pointer-events: none;
}

@keyframes matchCtaPulse {
  0%,
  100% {
    filter: brightness(1);
    box-shadow: 0 8rpx 28rpx rgba(22, 185, 84, 0.36), 0 0 0 0 rgba(22, 185, 84, 0.36);
  }
  50% {
    filter: brightness(1.12);
    box-shadow: 0 10rpx 38rpx rgba(22, 185, 84, 0.44), 0 0 0 16rpx rgba(22, 185, 84, 0);
  }
}

@keyframes matchCtaShimmer {
  0% {
    left: -65%;
  }
  65%,
  100% {
    left: 130%;
  }
}

.bar-btn--pressed {
  opacity: 0.84;
}

.bar-primary-btn[disabled],
.bar-secondary-btn[disabled] {
  opacity: 0.56;
}
</style>
