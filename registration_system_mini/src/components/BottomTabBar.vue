<script setup lang="ts">
import { computed, ref } from "vue";
import { useNotificationCenter } from "@/stores/notificationCenter";
import { useTeamContext } from "@/stores/teamContext";
import { useMiniReviewStatus } from "@/stores/miniReview";
import ConfirmDialog from "@/components/ui/ConfirmDialog.vue";
import { useConfirmDialog } from "@/components/ui/useConfirmDialog";
import { useOverlayPresence } from "@/components/ui/useOverlayPresence";
import { prefersReducedMotion } from "@/utils/reducedMotion";
import { MATCH_CREATION_IDENTITY_HINT } from "@/utils/matchCreationAccess";
import homeIconUrl from "@/static/tab-png/home.png";
import challengeIconUrl from "@/static/tab-png/challenge.png";
import statsIconUrl from "@/static/tab-png/stats.png";
import userIconUrl from "@/static/tab-png/user.png";

import { tabBarSelectedIcons } from "./tabBarSelectedIcons";
import { useAccentTheme } from "@/stores/theme";

import { tabBarMotion, tabIndicatorTransform } from "./tabBarMotion";
import type { TabKey } from "./tabBarMotion";

const props = defineProps<{
  current: TabKey;
}>();

const { accentTheme } = useAccentTheme();
const { currentTeam, currentIdentity, currentUser } = useTeamContext();
const { unreadCount } = useNotificationCenter();
const { shouldHideCreationEntrances } = useMiniReviewStatus();
const {
  confirmDialogVisible,
  confirmDialogState,
  confirm: confirmDialog,
  handleConfirmPrimary,
  handleConfirmSecondary,
  handleConfirmClose,
  handleConfirmLink,
} = useConfirmDialog();
const isOpen = ref(false);
// 创建菜单退场时序：关闭后遮罩在淡出期间继续拦截点击（防点穿），动画结束才放行；
// 快速关开不会残留旧回调。时长与 --ui-motion-overlay-duration 一致，关闭时刻实时
// 读取"减少动态效果"设置。
const { rendered: menuRendered, leaving: menuLeaving } = useOverlayPresence(
  isOpen,
  { leaveDurationMs: () => prefersReducedMotion() ? 0 : 210 },
);
const shouldShowCreateEntry = computed(() => !shouldHideCreationEntrances.value);
// 散人（无可管理球队/场馆身份）不能以球队名义创建比赛；按钮置灰但可点击触发引导。
const matchCreationDisabled = computed(() => {
  let disabled = !currentIdentity.value;
  // #ifdef MP-WEIXIN
  // 与创建页一致按当前球队判断；场馆身份不依赖球队。
  disabled = !currentTeam.value?.canManageTeam && !currentUser.value?.is_venue;
  // #endif
  return disabled;
});

const items: Array<{
  key: TabKey;
  label: string;
  path: string;
  icon: string;
}> = [
  {
    key: "home",
    label: "首页",
    path: "/pages/home/index",
    icon: homeIconUrl,
  },
  {
    key: "challenge",
    label: "约队",
    path: "/pages/activities/index",
    icon: challengeIconUrl,
  },
  {
    key: "stats",
    label: "统计",
    path: "/pages/teams/index",
    icon: statsIconUrl,
  },
  {
    key: "mine",
    label: "我的",
    path: "/pages/user/index",
    icon: userIconUrl,
  },
];

function iconFor(item: typeof items[number]) {
  // #ifdef MP-WEIXIN
  const icons = { home: "house", challenge: "football", stats: "chart-column", mine: "user-round" };
  return `/static/app-icons/${icons[item.key]}-${props.current === item.key ? 'active' : 'inactive'}.png`;
  // #endif
  return props.current === item.key ? tabBarSelectedIcons[accentTheme.value][item.key] : item.icon;
}

const switchingTab = ref(false);
const indicatorMotion = computed(() => tabBarMotion.active.value?.to === props.current ? tabBarMotion.active.value : null);
const indicatorStyle = computed(() => ({
  transform: tabIndicatorTransform(props.current, shouldShowCreateEntry.value),
  "--tab-indicator-from": tabIndicatorTransform(indicatorMotion.value?.from ?? props.current, shouldShowCreateEntry.value),
}));

function switchTab(path: string) {
  // 当前页重复点击不重新触发生命周期；切换期间也不叠加路由请求。
  const target = items.find(item => item.path === path);
  if (switchingTab.value || !target || target.key === props.current) return;
  if (isOpen.value) isOpen.value = false;
  switchingTab.value = true;
  const motionId = tabBarMotion.prepare(props.current, target.key);
  uni.switchTab({
    url: path,
    fail: () => { tabBarMotion.cancel(motionId); },
    complete: () => { switchingTab.value = false; },
  });
}

function openSheet() {
  if (!shouldShowCreateEntry.value) return;
  isOpen.value = !isOpen.value;
}

function closeSheet() {
  // 退场淡出期间的重复点击不重启关闭流程。
  if (!isOpen.value) return;
  isOpen.value = false;
}

function handleCreateMatch() {
  // 事件入口检查菜单可见状态：关闭/退场中不触发创建跳转（与 pointer-events 禁点双保险）。
  if (!menuRendered.value || menuLeaving.value) return;
  closeSheet();
  if (matchCreationDisabled.value) {
    void confirmDialog(MATCH_CREATION_IDENTITY_HINT);
    return;
  }

  // #ifdef MP-WEIXIN
  if (currentUser.value?.is_venue) {
    openVenueCreation();
    return;
  }
  // #endif

  if (!currentTeam.value) {
    uni.showToast({
      title: "请先完成登录并加入球队",
      icon: "none",
    });
    return;
  }

  if (!currentTeam.value.canManageTeam) {
    uni.showToast({
      title: "只有队长或领队可以创建比赛",
      icon: "none",
    });
    return;
  }

  uni.navigateTo({
    url: "/pages/matches/create/index",
  });
}

// 场馆发布场馆组局；同时是队长或领队时先选比赛类型。
function openVenueCreation() {
  const venueUrl = "/pages/challenges/create-individual/index?mode=venue";
  if (!currentTeam.value?.canManageTeam) {
    uni.navigateTo({ url: venueUrl });
    return;
  }
  uni.showActionSheet({
    itemList: ["场馆组局", "球队比赛"],
    success: ({ tapIndex }) => {
      uni.navigateTo({ url: tapIndex === 0 ? venueUrl : "/pages/matches/create/index" });
    },
  });
}

function handleCreateTeam() {
  if (!menuRendered.value || menuLeaving.value) return;
  closeSheet();
  // 创建球队对所有用户开放（一人可创建多支球队），直达独立的创建页。
  uni.navigateTo({
    url: "/pages/teams/create/index",
  });
}

function handleCreateIndividualChallenge() {
  if (!menuRendered.value || menuLeaving.value) return;
  closeSheet();
  // 散人约球：无球队概念的独立发布页（online_pickup，POST /matches）。
  uni.navigateTo({
    url: "/pages/challenges/create-individual/index",
  });
}
</script>

<template>
  <view class="custom-tabbar-shell" :class="{ 'custom-tabbar-shell--home': props.current === 'home' }">
    <!-- #ifdef MP-WEIXIN -->
    <view :class="['mp-dock', shouldShowCreateEntry ? 'mp-dock--with-plus' : 'mp-dock--plain']">
      <view class="mp-dock-surface">
        <view v-if="shouldShowCreateEntry" class="mp-dock-backdrop" aria-hidden="true">
          <view class="mp-dock-curve" />
          <view class="mp-dock-safe-fill" />
        </view>
        <view v-else class="mp-dock-flat-bg" aria-hidden="true" />

        <view :class="['mp-dock-items', shouldShowCreateEntry ? '' : 'mp-dock-items--two']">
          <view
            :class="['mp-dock-item', props.current === 'home' ? 'mp-dock-item--active' : '']"
            hover-class="mp-dock-item--pressed"
            :hover-stay-time="100"
            @tap="switchTab('/pages/home/index')"
          >
            <view class="mp-dock-icon-wrap">
              <view
                :class="[
                  'mp-dock-icon',
                  props.current === 'home' ? 'mp-dock-icon--discover-active' : 'mp-dock-icon--discover',
                ]"
              />
            </view>
            <text class="mp-dock-label">发现</text>
          </view>

          <view v-if="shouldShowCreateEntry" class="mp-dock-center-spacer" />

          <view
            :class="['mp-dock-item', props.current === 'mine' ? 'mp-dock-item--active' : '']"
            hover-class="mp-dock-item--pressed"
            :hover-stay-time="100"
            @tap="switchTab('/pages/user/index')"
          >
            <view class="mp-dock-icon-wrap">
              <view
                :class="[
                  'mp-dock-icon',
                  props.current === 'mine' ? 'mp-dock-icon--mine-active' : 'mp-dock-icon--mine',
                ]"
              />
              <view v-if="unreadCount > 0" class="mp-dock-dot" aria-label="有未读消息" />
            </view>
            <text class="mp-dock-label">我的</text>
          </view>
        </view>

        <view
          v-if="shouldShowCreateEntry"
          :class="['mp-dock-plus', isOpen ? 'mp-dock-plus--open' : '']"
          hover-class="mp-dock-plus--pressed"
          :hover-stay-time="100"
          role="button"
          aria-label="发起比赛"
          @tap="openSheet"
        >
          <view class="mp-dock-plus-icon" />
        </view>
      </view>
    </view>
    <!-- #endif -->

    <!-- #ifndef MP-WEIXIN -->
    <view :class="['custom-tabbar', shouldShowCreateEntry ? '' : 'custom-tabbar-no-create']">
      <view class="custom-tab-indicator-track" aria-hidden="true">
        <view
          :key="indicatorMotion ? indicatorMotion.id : 0"
          class="custom-tab-item custom-tab-indicator-lane"
          :class="indicatorMotion ? 'custom-tab-indicator-lane--moving' : ''"
          :style="indicatorStyle"
        >
          <view class="custom-tab-indicator" />
        </view>
      </view>
      <template v-if="shouldShowCreateEntry">
        <view
          v-for="item in items.slice(0, 2)"
          :key="item.key"
          :class="['custom-tab-item', props.current === item.key ? 'custom-tab-item-active' : '']"
          hover-class="custom-tab-item--pressed"
          :hover-stay-time="100"
          @tap="switchTab(item.path)"
        >
          <view class="custom-tab-icon-shell">
            <image
              class="custom-tab-icon-image"
              :class="props.current === item.key ? 'custom-tab-icon-image--selected' : ''"
              :src="iconFor(item)"
              mode="aspectFit"
            />
            <view v-if="item.key === 'mine' && unreadCount > 0" class="custom-tab-badge">
              {{ unreadCount > 99 ? "99+" : unreadCount }}
            </view>
          </view>
          <text class="custom-tab-label">{{ item.label }}</text>
        </view>

        <view class="custom-tab-item custom-tab-item-center">
          <view :class="['custom-tab-plus', isOpen ? 'custom-tab-plus-open' : '']" @tap="openSheet">
            <text class="custom-tab-plus-symbol">{{ isOpen ? "×" : "+" }}</text>
          </view>
        </view>

        <view
          v-for="item in items.slice(2)"
          :key="item.key"
          :class="['custom-tab-item', props.current === item.key ? 'custom-tab-item-active' : '']"
          hover-class="custom-tab-item--pressed"
          :hover-stay-time="100"
          @tap="switchTab(item.path)"
        >
          <view class="custom-tab-icon-shell">
            <image
              class="custom-tab-icon-image"
              :class="props.current === item.key ? 'custom-tab-icon-image--selected' : ''"
              :src="iconFor(item)"
              mode="aspectFit"
            />
            <view v-if="item.key === 'mine' && unreadCount > 0" class="custom-tab-badge">
              {{ unreadCount > 99 ? "99+" : unreadCount }}
            </view>
          </view>
          <text class="custom-tab-label">{{ item.label }}</text>
        </view>
      </template>

      <template v-else>
        <view
          v-for="item in items"
          :key="item.key"
          :class="['custom-tab-item', props.current === item.key ? 'custom-tab-item-active' : '']"
          hover-class="custom-tab-item--pressed"
          :hover-stay-time="100"
          @tap="switchTab(item.path)"
        >
          <view class="custom-tab-icon-shell">
            <image
              class="custom-tab-icon-image"
              :class="props.current === item.key ? 'custom-tab-icon-image--selected' : ''"
              :src="iconFor(item)"
              mode="aspectFit"
            />
            <view v-if="item.key === 'mine' && unreadCount > 0" class="custom-tab-badge">
              {{ unreadCount > 99 ? "99+" : unreadCount }}
            </view>
          </view>
          <text class="custom-tab-label">{{ item.label }}</text>
        </view>
      </template>
    </view>
    <!-- #endif -->

    <view
      v-if="shouldShowCreateEntry"
      :class="[
        'create-menu-overlay',
        menuRendered && !menuLeaving ? 'create-menu-overlay-open' : '',
        menuLeaving ? 'create-menu-overlay-closing' : '',
      ]"
      @tap="closeSheet"
    >
      <view class="create-menu-backdrop" />
      <view class="create-menu-actions" @tap.stop>
        <view
          :class="['create-menu-action', 'create-menu-action-left', matchCreationDisabled ? 'create-menu-action-disabled' : '']"
          @tap="handleCreateMatch"
        >
          <view class="create-menu-action-button">
            <view class="create-menu-action-icon create-menu-icon-match">
              <view class="create-menu-field-line" />
              <view class="create-menu-field-circle" />
            </view>
          </view>
          <text class="create-menu-action-label">创建比赛</text>
        </view>

        <view class="create-menu-action create-menu-action-center" @tap="handleCreateIndividualChallenge">
          <view class="create-menu-action-button">
            <view class="create-menu-action-icon create-menu-icon-ball">
              <view class="create-menu-ball-panel create-menu-ball-panel-top" />
              <view class="create-menu-ball-panel create-menu-ball-panel-left" />
              <view class="create-menu-ball-panel create-menu-ball-panel-right" />
            </view>
          </view>
          <text class="create-menu-action-label">创建散人约球</text>
        </view>

        <view class="create-menu-action create-menu-action-right" @tap="handleCreateTeam">
          <view class="create-menu-action-button">
            <view class="create-menu-action-icon create-menu-icon-team">
              <view class="create-menu-person create-menu-person-side">
                <view class="create-menu-person-head" />
                <view class="create-menu-person-body" />
              </view>
              <view class="create-menu-person create-menu-person-main">
                <view class="create-menu-person-head" />
                <view class="create-menu-person-body" />
              </view>
              <view class="create-menu-person create-menu-person-side">
                <view class="create-menu-person-head" />
                <view class="create-menu-person-body" />
              </view>
            </view>
          </view>
          <text class="create-menu-action-label">创建球队</text>
        </view>
      </view>
    </view>
    <!-- 散人点击“创建比赛”时的身份引导弹窗（统一风格，单按钮提示）。 -->
    <!-- 根节点 shell 为让点击穿透设了 pointer-events:none，弹窗需显式恢复可点击。 -->
    <ConfirmDialog
      class="tabbar-confirm-dialog"
      :visible="confirmDialogVisible"
      :title="confirmDialogState.title"
      :message="confirmDialogState.message"
      :highlight="confirmDialogState.highlight"
      :link-text="confirmDialogState.linkText"
      :image-src="confirmDialogState.imageSrc"
      :image-caption="confirmDialogState.imageCaption"
      :second-image-src="confirmDialogState.secondImageSrc"
      :second-image-caption="confirmDialogState.secondImageCaption"
      :primary-text="confirmDialogState.primaryText"
      :secondary-text="confirmDialogState.secondaryText"
      :primary-tone="confirmDialogState.primaryTone"
      @primary="handleConfirmPrimary"
      @secondary="handleConfirmSecondary"
      @close="handleConfirmClose"
      @link="handleConfirmLink"
    />
  </view>
</template>

<style scoped>
.custom-tabbar-shell {
  pointer-events: none;
}

/* shell 关闭指针事件让页面可点，嵌在内的确认弹窗要恢复，否则按钮/遮罩都无法点击。 */
.tabbar-confirm-dialog {
  pointer-events: auto;
}

.custom-tabbar {
  pointer-events: auto;
}

.custom-tab-icon-image--selected { filter: none; }
.custom-tab-item-active .custom-tab-label {
  color: var(--ui-tabbar-selected-text);
}

/* 轨道与底栏使用同样的内边距；圆角色块包住图标和文字，随整个 tab 平移。 */
.custom-tab-indicator-track {
  position: absolute;
  top: 4rpx;
  bottom: 4rpx;
  left: 12rpx;
  right: 12rpx;
  pointer-events: none;
}
.custom-tab-indicator-lane {
  position: absolute;
  top: 0;
  left: 0;
  width: calc(25% - 33rpx);
}
.custom-tabbar-no-create .custom-tab-indicator-lane { width: 25%; }
.custom-tab-indicator {
  width: 100rpx;
  max-width: calc(100% - 16rpx);
  height: 92rpx;
  flex-shrink: 0;
  border-radius: var(--ui-radius-round);
  background: var(--ui-tabbar-selected-bg);
}
.custom-tab-indicator-lane--moving {
  animation: tab-indicator-slide var(--ui-motion-switch-duration) var(--ui-motion-ease-out) backwards;
}
@keyframes tab-indicator-slide {
  from { transform: var(--tab-indicator-from); }
}
@media (prefers-reduced-motion: reduce) {
  .custom-tab-indicator-lane--moving { animation: none; }
}

.custom-tabbar-no-create {
  grid-template-columns: 1fr 1fr 1fr 1fr;
}

.custom-tab-plus {
  transition: transform var(--ui-motion-expand-duration) var(--ui-motion-ease-out);
}

.custom-tab-plus-open {
  transform: rotate(135deg);
}

/* #ifdef MP-WEIXIN */
/* 贴底优雅大弧度凹槽白底 TabBar（仅 发现 + 中央悬浮「+」 + 我的），对齐高保真原型。 */
.mp-dock {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 55;
  pointer-events: none;
}

.mp-dock-surface {
  position: relative;
  width: 100%;
  min-height: calc(132rpx + env(safe-area-inset-bottom));
  pointer-events: none;
}

.mp-dock-backdrop {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  pointer-events: auto;
  filter: drop-shadow(0 -8rpx 36rpx rgba(31, 41, 88, 0.08));
}

.mp-dock-curve {
  width: 100%;
  height: 132rpx;
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 390 66%22 preserveAspectRatio=%22none%22%3E%3Cpath d=%22M0 24 C0 10.7 10.7 0 24 0 H126 C152 0 162 34 195 34 C228 34 238 0 264 0 H366 C379.3 0 390 10.7 390 24 V66 H0 Z%22 fill=%22%23ffffff%22/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-size: 100% 100%;
}

.mp-dock-safe-fill {
  width: 100%;
  height: env(safe-area-inset-bottom);
  margin-top: -2rpx;
  background: #ffffff;
}

.mp-dock-flat-bg {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: calc(132rpx + env(safe-area-inset-bottom));
  border-radius: 48rpx 48rpx 0 0;
  background: #ffffff;
  box-shadow: 0 -8rpx 36rpx rgba(31, 41, 88, 0.08);
  pointer-events: auto;
}

.mp-dock-items {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 128rpx;
  display: grid;
  grid-template-columns: 1fr 208rpx 1fr;
  align-items: center;
  padding-bottom: 4rpx;
  pointer-events: auto;
}

.mp-dock-items--two {
  grid-template-columns: 1fr 1fr;
}

.mp-dock-center-spacer {
  height: 100%;
  pointer-events: none;
}

.mp-dock-item {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  color: #9ba5b8;
  transition: opacity var(--ui-motion-press-duration) ease;
}

.mp-dock-item--pressed {
  opacity: 0.72;
}

.mp-dock-item--active {
  color: #5b6cf9;
}

.mp-dock-icon-wrap {
  position: relative;
  width: 48rpx;
  height: 48rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mp-dock-icon {
  width: 48rpx;
  height: 48rpx;
  background-repeat: no-repeat;
  background-position: center;
  background-size: 100% 100%;
}

.mp-dock-icon--discover {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22%239ba5b8%22%3E%3Ccircle cx=%2212%22 cy=%2212%22 r=%2210%22/%3E%3Cpath d=%22M15.6 8.4l-2.3 5.7-5.7 2.3 2.3-5.7 5.7-2.3z%22 fill=%22%23ffffff%22/%3E%3C/svg%3E");
}

.mp-dock-icon--discover-active {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22%235b6cf9%22%3E%3Ccircle cx=%2212%22 cy=%2212%22 r=%2210%22/%3E%3Cpath d=%22M15.6 8.4l-2.3 5.7-5.7 2.3 2.3-5.7 5.7-2.3z%22 fill=%22%23ffffff%22/%3E%3C/svg%3E");
}

.mp-dock-icon--mine {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22%239ba5b8%22%3E%3Ccircle cx=%2212%22 cy=%228.2%22 r=%224.2%22/%3E%3Cpath d=%22M5 19.6c0-3.3 3.1-5.6 7-5.6s7 2.3 7 5.6a1.4 1.4 0 0 1-1.4 1.4H6.4A1.4 1.4 0 0 1 5 19.6z%22/%3E%3C/svg%3E");
}

.mp-dock-icon--mine-active {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22%235b6cf9%22%3E%3Ccircle cx=%2212%22 cy=%228.2%22 r=%224.2%22/%3E%3Cpath d=%22M5 19.6c0-3.3 3.1-5.6 7-5.6s7 2.3 7 5.6a1.4 1.4 0 0 1-1.4 1.4H6.4A1.4 1.4 0 0 1 5 19.6z%22/%3E%3C/svg%3E");
}

.mp-dock-dot {
  position: absolute;
  top: -2rpx;
  right: -4rpx;
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: #ef4444;
  border: 3rpx solid #ffffff;
}

.mp-dock-label {
  font-size: 24rpx;
  line-height: 1.1;
  font-weight: 600;
  color: inherit;
}

.mp-dock-plus {
  position: absolute;
  left: 50%;
  top: -28rpx;
  transform: translateX(-50%);
  width: 116rpx;
  height: 116rpx;
  border-radius: 50%;
  background: linear-gradient(145deg, #6876ff 0%, #5563f5 100%);
  box-shadow: 0 16rpx 44rpx rgba(88, 102, 246, 0.42);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  transition: transform var(--ui-motion-expand-duration) var(--ui-motion-ease-out), opacity var(--ui-motion-press-duration) ease;
}

.mp-dock-plus--pressed {
  opacity: 0.9;
}

.mp-dock-plus--open {
  transform: translateX(-50%) rotate(45deg);
}

.mp-dock-plus-icon {
  width: 56rpx;
  height: 56rpx;
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23ffffff%22 stroke-width=%222.6%22 stroke-linecap=%22round%22%3E%3Cpath d=%22M12 5v14M5 12h14%22/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: center;
  background-size: 100% 100%;
}
/* #endif */

.create-menu-overlay {
  position: fixed;
  inset: 0;
  z-index: 54;
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--ui-motion-overlay-duration) ease;
}

.create-menu-overlay-open {
  opacity: 1;
  pointer-events: auto;
}

/* 淡出期间保持点击拦截，直到退场结束才放行页面（防点穿）。 */
.create-menu-overlay-closing {
  opacity: 0;
  pointer-events: auto;
}

.create-menu-backdrop {
  position: absolute;
  inset: 0;
  background: var(--ui-color-overlay);
  backdrop-filter: blur(12rpx);
}

.create-menu-actions {
  position: absolute;
  left: 0;
  right: 0;
  bottom: var(--ui-tabbar-clearance);
  height: 300rpx;
  pointer-events: none;
}

.create-menu-action {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18rpx;
  width: 180rpx;
  color: var(--ui-color-hero-fg);
  font-size: 25rpx;
  font-weight: 600;
  text-align: center;
  opacity: 0;
  transform: translateY(70rpx) scale(0.82);
  transition: opacity var(--ui-motion-overlay-duration) ease, transform var(--ui-motion-overlay-duration) var(--ui-motion-ease-out);
  pointer-events: none;
}

.create-menu-overlay-open .create-menu-action {
  opacity: 1;
  transform: translateY(0) scale(1);
  pointer-events: auto;
}

.create-menu-action-left {
  left: 76rpx;
  bottom: 20rpx;
  transition-delay: 20ms;
}

.create-menu-action-center {
  left: 50%;
  bottom: 106rpx;
  transform: translateX(-50%) translateY(70rpx) scale(0.82);
  transition-delay: 70ms;
}

.create-menu-overlay-open .create-menu-action-center {
  transform: translateX(-50%) translateY(0) scale(1);
}

.create-menu-action-right {
  right: 76rpx;
  bottom: 20rpx;
  transition-delay: 120ms;
}

/* 禁用态保持可点击（点击弹窗引导开通身份），只做视觉降级。 */
.create-menu-action-disabled {
  opacity: 0.45;
  filter: grayscale(1);
}

/* 创建入口圆形按钮：主题色底 + 柔和阴影，图标为墨色线稿。 */
.create-menu-action-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 116rpx;
  height: 116rpx;
  border-radius: var(--ui-radius-round);
  background: var(--ui-color-accent);
  box-shadow: var(--ui-shadow-card);
}

.create-menu-action-icon {
  position: relative;
  width: 54rpx;
  height: 54rpx;
}

.create-menu-icon-match {
  border: 6rpx solid var(--ui-color-text);
  border-radius: 14rpx;
  box-sizing: border-box;
}

.create-menu-field-line {
  position: absolute;
  left: 50%;
  top: 0;
  bottom: 0;
  width: 6rpx;
  margin-left: -3rpx;
  background: var(--ui-color-text);
}

.create-menu-field-circle {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 18rpx;
  height: 18rpx;
  margin-left: -9rpx;
  margin-top: -9rpx;
  border: 5rpx solid var(--ui-color-text);
  border-radius: var(--ui-radius-round);
  box-sizing: border-box;
  background: var(--ui-color-surface);
}

.create-menu-icon-ball {
  border: 6rpx solid var(--ui-color-text);
  border-radius: var(--ui-radius-round);
  box-sizing: border-box;
}

.create-menu-ball-panel {
  position: absolute;
  background: var(--ui-color-text);
  border-radius: var(--ui-radius-round);
}

.create-menu-ball-panel-top {
  left: 50%;
  top: 10rpx;
  width: 16rpx;
  height: 16rpx;
  margin-left: -8rpx;
}

.create-menu-ball-panel-left {
  left: 9rpx;
  bottom: 10rpx;
  width: 18rpx;
  height: 8rpx;
  transform: rotate(35deg);
}

.create-menu-ball-panel-right {
  right: 9rpx;
  bottom: 10rpx;
  width: 18rpx;
  height: 8rpx;
  transform: rotate(-35deg);
}

.create-menu-icon-team {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 2rpx;
}

.create-menu-person {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.create-menu-person-main {
  transform: translateY(-4rpx);
}

.create-menu-person-head {
  width: 16rpx;
  height: 16rpx;
  border-radius: var(--ui-radius-round);
  background: var(--ui-color-text);
}

.create-menu-person-body {
  width: 20rpx;
  height: 22rpx;
  margin-top: 3rpx;
  border-radius: 12rpx 12rpx 5rpx 5rpx;
  background: var(--ui-color-text);
}

.create-menu-person-side .create-menu-person-head {
  width: 13rpx;
  height: 13rpx;
}

.create-menu-person-side .create-menu-person-body {
  width: 16rpx;
  height: 18rpx;
}

.create-menu-action-label {
  line-height: 1.25;
  text-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.45);
}

/* #ifdef MP-WEIXIN */
.create-menu-actions {
  bottom: calc(176rpx + env(safe-area-inset-bottom));
}

.create-menu-action-button {
  background: linear-gradient(145deg, #6876ff 0%, #5563f5 100%);
  box-shadow: 0 12rpx 32rpx rgba(88, 102, 246, 0.34);
}

.create-menu-icon-match,
.create-menu-icon-ball {
  border-color: #ffffff;
}

.create-menu-field-line,
.create-menu-ball-panel,
.create-menu-person-head,
.create-menu-person-body {
  background: #ffffff;
}

.create-menu-field-circle {
  border-color: #ffffff;
  background: #5b6cf9;
}
/* #endif */

/* #ifdef H5 */
/* 宽屏 H5 下页面内容收敛为居中 750rpx 列，弹出菜单跟随该列而不是贴住窗口边缘。 */
.create-menu-actions {
  left: 50%;
  right: auto;
  width: 100%;
  max-width: 750rpx;
  transform: translateX(-50%);
}
/* #endif */

/* H5 减少动态效果：菜单直接切换、无缩放位移过渡（JS 侧同步跳过移除延迟）。 */
@media (prefers-reduced-motion: reduce) {
  .create-menu-overlay,
  .create-menu-action,
  .custom-tab-plus {
    transition: none;
  }
}
</style>
