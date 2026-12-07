<script setup lang="ts">
// #ifdef MP-WEIXIN
import AppIcon from "@/components/ui/AppIcon.vue";
// #endif
import { usePageRefresh } from "@/composables/usePageRefresh";
// #ifdef MP-WEIXIN
import { useSwipeTabHeight } from "@/composables/useSwipeTabHeight";
// #endif
import { useAccentTheme } from "@/stores/theme";
import { computed, ref } from "vue";
import { onShow } from "@dcloudio/uni-app";
import AppTabHeader from "@/components/AppTabHeader.vue";
import RunningLoader from "@/components/ui/RunningLoader.vue";
import SegmentedControl from "@/components/ui/SegmentedControl.vue";
import AppSurface from "@/components/ui/AppSurface.vue";
import CaptainThreadsSection from "./components/CaptainThreadsSection.vue";
import { listNotifications, markNotificationRead } from "@/api/notification";
import { setCaptainUnreadCount, setUnreadCount, syncUnreadCount, useNotificationCenter } from "@/stores/notificationCenter";
import { ensureSessionReady, useAppSession } from "@/stores/appSession";
import type { BackendNotification } from "@/types/backend";
import { getCustomNavMetrics } from "@/utils/customNav";
import { buildNotificationItems } from "@/utils/viewModels";
import { useCaptainThreads } from "./useCaptainThreads";

const { themePageStyle } = useAccentTheme();

const navMetrics = getCustomNavMetrics();
const isLoading = ref(false);
const hasLoadedOnce = ref(false);
const errorMessage = ref("");
const notifications = ref<BackendNotification[]>([]);

type NoticeBoardTab = "notifications" | "captainMessages";

// 分段标签带各自未读数：统一用 store 的服务端口径（进页 sync 即拉取），
// 不依赖当前板块是否已加载列表，避免「切过去才出现角标」。
const boardOptions = computed(() => [
  { label: notificationUnreadCount.value > 0 ? `通知 ${notificationUnreadCount.value}` : "通知", value: "notifications" },
  { label: captainUnreadCount.value > 0 ? `留言 ${captainUnreadCount.value}` : "留言", value: "captainMessages" },
]);
const activeBoardTab = ref<NoticeBoardTab>("notifications");

const { currentUser } = useAppSession();
const { notificationUnreadCount, captainUnreadCount } = useNotificationCenter();
const myUserId = computed(() => currentUser.value?.id ?? null);
const captainThreads = useCaptainThreads(myUserId);

const notificationItems = computed(() => buildNotificationItems(notifications.value));
const unreadCount = computed(() => notifications.value.filter((item) => !item.read_at).length);
const showInitialLoadingState = computed(() => isLoading.value && !hasLoadedOnce.value);
const pageStyle = computed(() => ({
  paddingTop: `${navMetrics.pageTopPadding + 8}px`,
}));

async function loadNotifications() {
  isLoading.value = true;
  errorMessage.value = "";

  try {
    await ensureSessionReady();
    notifications.value = await listNotifications({ limit: 50 });

    // 已读完全由用户点击通知驱动：进页不再自动清红点，角标同步真实未读数。
    await syncUnreadCount({ skipEnsure: true });
    hasLoadedOnce.value = true;
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "通知加载失败";
  } finally {
    isLoading.value = false;
  }
}

async function openNotification(item: { id: number; relatedPath: string; read: boolean }) {
  // 点击通知才算已读；无详情链接的历史通知同样可读，标记失败不阻断有效详情跳转。
  if (!item.read) {
    try {
      await markNotificationRead(item.id);
      notifications.value = notifications.value.map((notification) => (
        notification.id === item.id
          ? { ...notification, read_at: notification.read_at ?? new Date().toISOString() }
          : notification
      ));
      setUnreadCount(Math.max(notificationUnreadCount.value - 1, 0));
      void syncUnreadCount({ skipEnsure: true }).catch(() => {});
    } catch {
      // 已读标记失败时仍进入详情，下次进列表重新拉取真实状态。
    }
  }
  if (item.relatedPath) uni.navigateTo({ url: item.relatedPath });
}

function openCaptainThread(threadId: string) {
  const thread = captainThreads.items.value.find((item) => item.id === threadId);
  uni.navigateTo({
    url: `/pages/messages/thread/index?id=${threadId}`,
    complete: () => {
      // 打开即视为已读：本地清该串未读，返回后 sync 再与服务端对齐。
      setCaptainUnreadCount(Math.max(captainThreads.unreadTotal.value - (thread?.unread ?? 0), 0));
    },
  });
}

function handleBoardTabChange(value: string) {
  const next: NoticeBoardTab = value === "captainMessages" ? "captainMessages" : "notifications";
  activeBoardTab.value = next;
  if (next === "captainMessages" && !captainThreads.hasLoadedOnce.value) {
    void captainThreads.loadPage();
  }
}

// #ifdef MP-WEIXIN
const boardTabIndex = computed(() => (activeBoardTab.value === "captainMessages" ? 1 : 0));

const noticeMeasureKey = computed(() =>
  [
    activeBoardTab.value,
    notificationItems.value.length,
    showInitialLoadingState.value ? "1" : "0",
    errorMessage.value,
    captainThreads.items.value.length,
    captainThreads.isLoading.value ? "1" : "0",
    captainThreads.errorMessage.value,
  ].join("|"),
);

const { swiperStyle: noticeSwiperStyle } = useSwipeTabHeight({
  getActiveSelector: () => `#notice-pane-${activeBoardTab.value}`,
  deps: noticeMeasureKey,
  minHeightPx: 240,
  settleDelayMs: 90,
});

function handleNoticeSwiperChange(event: { detail?: { current?: number } }) {
  const nextIndex = event?.detail?.current;
  if (typeof nextIndex !== "number") return;
  const nextTab: NoticeBoardTab = nextIndex === 1 ? "captainMessages" : "notifications";
  if (nextTab !== activeBoardTab.value) {
    handleBoardTabChange(nextTab);
  }
}
// #endif

onShow(() => {
  void loadNotifications();
  if (activeBoardTab.value === "captainMessages") {
    void captainThreads.loadPage();
  }
});
usePageRefresh(async () => {
  await Promise.all([loadNotifications(), ...(activeBoardTab.value === 'captainMessages' ? [captainThreads.loadPage()] : [])]);
});
</script>

<template>
  <page-meta :page-style="themePageStyle" />
  <view class="app-theme-scope ui-card-page notice-page" :style="[themePageStyle, pageStyle]">
    <AppTabHeader title="消息中心" showBack />

    <SegmentedControl
      :model-value="activeBoardTab"
      :options="boardOptions"
      class="notice-board-segment"
      @update:model-value="handleBoardTabChange"
    />

    <!-- #ifdef MP-WEIXIN -->
    <swiper
      class="notice-board-swiper"
      :current="boardTabIndex"
      :duration="260"
      :style="noticeSwiperStyle"
      @change="handleNoticeSwiperChange"
    >
      <swiper-item class="notice-board-swiper__item">
        <view id="notice-pane-notifications" class="notice-board-pane">
          <view v-if="errorMessage" class="notice-empty ui-card-panel">{{ errorMessage }}</view>
          <RunningLoader v-else-if="showInitialLoadingState" text="正在收取战报" />

          <view v-else class="notice-loaded-content">
            <view v-if="notificationItems.length" class="notice-summary"><text>未读 {{ unreadCount }} 条</text><text>点击通知标记已读</text></view>

            <view v-if="notificationItems.length" class="notice-list">
              <view v-for="item in notificationItems" :key="item.id" class="notice-item-shell" hover-class="notice-item-shell--pressed" role="button" @tap="void openNotification(item)">
                <view class="notice-card-top">
                  <text class="notice-card-title">{{ item.title }}</text>
                  <text :class="['notice-kind-chip', item.read ? '' : 'notice-kind-chip-unread']">{{ item.kindLabel }}</text>
                </view>
                <text class="notice-card-copy">{{ item.content }}</text>
                <view class="notice-card-bottom">
                  <text class="notice-card-time">{{ item.createdAtLabel }}</text>
                  <view class="notice-card-action"><text>{{ item.relatedPath ? "查看详情" : item.read ? "已读" : "标为已读" }}</text><AppIcon v-if="item.relatedPath" name="chevron-right" size="var(--ui-icon-sm)" tone="muted" /></view>
                </view>
              </view>
            </view>
            <view v-else class="notice-empty ui-card-panel">当前没有可展示的通知。</view>
          </view>
        </view>
      </swiper-item>
      <swiper-item class="notice-board-swiper__item">
        <view id="notice-pane-captainMessages" class="notice-board-pane">
          <CaptainThreadsSection
            :items="captainThreads.items.value"
            :is-loading="captainThreads.isLoading.value"
            :is-loading-more="captainThreads.isLoadingMore.value"
            :has-loaded-once="captainThreads.hasLoadedOnce.value"
            :error-message="captainThreads.errorMessage.value"
            :has-more="captainThreads.hasMore.value"
            @open="openCaptainThread"
            @retry="void captainThreads.loadPage()"
            @load-more="void captainThreads.loadMore()"
          />
        </view>
      </swiper-item>
    </swiper>
    <!-- #endif -->
    <!-- #ifndef MP-WEIXIN -->
    <!-- key 绑定分区：仅通知/队长留言切换时重播轻淡入；已读、分页加载不重播。 -->
    <view :key="activeBoardTab" class="notice-board-content">
      <template v-if="activeBoardTab === 'captainMessages'">
      <CaptainThreadsSection
        :items="captainThreads.items.value"
        :is-loading="captainThreads.isLoading.value"
        :is-loading-more="captainThreads.isLoadingMore.value"
        :has-loaded-once="captainThreads.hasLoadedOnce.value"
        :error-message="captainThreads.errorMessage.value"
        :has-more="captainThreads.hasMore.value"
        @open="openCaptainThread"
        @retry="void captainThreads.loadPage()"
        @load-more="void captainThreads.loadMore()"
      />
    </template>

      <template v-else>
      <view v-if="errorMessage" class="notice-empty ui-card-panel">{{ errorMessage }}</view>
      <RunningLoader v-else-if="showInitialLoadingState" text="正在收取战报" />

      <view v-else class="notice-loaded-content">
        <view v-if="notificationItems.length" class="notice-summary"><text>未读 {{ unreadCount }} 条</text><text>点击通知标记已读</text></view>

        <view v-if="notificationItems.length" class="notice-list">
          <view v-for="item in notificationItems" :key="item.id" class="notice-item-shell">
            <AppSurface
              variant="raised"
              interactive
              class="notice-card"
              @press="void openNotification(item)"
            >
              <view class="notice-card-top">
                <text class="notice-card-title">{{ item.title }}</text>
                <text :class="['notice-kind-chip', item.read ? '' : 'notice-kind-chip-unread']">{{ item.kindLabel }}</text>
              </view>
              <text class="notice-card-copy">{{ item.content }}</text>
              <view class="notice-card-bottom">
                <text class="notice-card-time">{{ item.createdAtLabel }}</text>
                <text class="notice-card-action">{{ item.relatedPath ? "查看详情" : item.read ? "已读" : "标为已读" }}</text>
              </view>
            </AppSurface>
          </view>
        </view>
        <view v-else class="notice-empty ui-card-panel">当前没有可展示的通知。</view>
      </view>
    </template>
    </view>
    <!-- #endif -->
  </view>
</template>

<style scoped>
@import "@/styles/page-surfaces.css";
@import "@/styles/list-surfaces.css";
/* #ifdef H5 */
.notice-item-shell { display: contents; }
/* #endif */

.notice-page {
  min-height: 100vh;
  padding: 0 28rpx 120rpx;
  background: var(--ui-color-page);
  box-sizing: border-box;
}

.notice-board-content {
  animation: notice-content-fade-in var(--ui-motion-switch-duration) var(--ui-motion-ease-out);
}

/* #ifdef MP-WEIXIN */
.notice-board-swiper {
  width: calc(100% + 16rpx);
  margin: 0 -8rpx;
  transition: height 220ms cubic-bezier(0.33, 0, 0.2, 1);
}
.notice-board-swiper__item,
.notice-board-pane {
  width: 100%;
  box-sizing: border-box;
}
.notice-board-pane {
  padding: 0 8rpx 20rpx;
}
/* #endif */

@keyframes notice-content-fade-in {
  from {
    opacity: 0;
    transform: translateY(6rpx);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* H5 减少动态效果：列表直接切换。 */
@media (prefers-reduced-motion: reduce) {
  .notice-board-content {
    animation: none;
  }
}

.notice-board-segment {
  margin-top: 22rpx;
}


.notice-list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
  margin-top: 20rpx;
}

.notice-card {
  padding: 24rpx;
}

.notice-card-top,
.notice-card-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
}

.notice-card-title {
  flex: 1;
  font-size: 30rpx;
  color: var(--ui-color-text);
  font-weight: 600;
}

.notice-kind-chip {
  padding: 8rpx 14rpx;
  border: var(--ui-border-default);
  border-radius: var(--ui-radius-button);
  background: var(--ui-color-surface);
  color: var(--ui-color-text-muted);
  font-size: 22rpx;
  font-weight: 500;
}

.notice-kind-chip-unread {
  background: var(--ui-color-danger-soft);
  color: var(--ui-color-danger);
}

.notice-card-copy {
  display: block;
  margin-top: 16rpx;
  font-size: 26rpx;
  color: var(--ui-color-text-muted);
  font-weight: 400;
  line-height: 1.6;
}

.notice-card-bottom {
  margin-top: 18rpx;
}

.notice-card-time,
.notice-card-action {
  font-size: 22rpx;
  font-weight: 400;
}

.notice-card-time {
  color: var(--ui-color-text-muted);
}

.notice-card-action {
  color: var(--ui-color-text);
}

.notice-empty {
  margin-top: 20rpx;
  padding: 26rpx;
  border: var(--ui-border-default);
  border-radius: var(--ui-radius-button);
  background: var(--ui-color-surface);
  color: var(--ui-color-text-muted);
  font-size: 28rpx;
  line-height: 1.6;
  font-weight: 400;
}


/* #ifdef H5 */
.notice-page {
  width: 100%;
  max-width: 750rpx;
  margin: 0 auto;
}

.notice-page :deep(.app-tab-header-shell) {
  left: 50%;
  right: auto;
  width: 100%;
  max-width: 750rpx;
  transform: translateX(-50%);
}
/* #endif */
.notice-summary { display: flex; justify-content: space-between; gap: 12rpx; margin: 22rpx 4rpx 0; font-size: 22rpx; color: var(--ui-color-text-muted); }

/* #ifdef MP-WEIXIN */
.notice-page { padding-right: var(--ui-page-padding-inline); padding-left: var(--ui-page-padding-inline); padding-bottom: var(--ui-page-padding-bottom); }
.notice-list { gap: var(--ui-card-gap); margin-top: var(--ui-space-4); }
.notice-item-shell { display: block; }
.notice-card-top,.notice-card-bottom { gap: var(--ui-space-3); align-items: flex-start; }
.notice-card-title { min-width: 0; font-size: var(--ui-text-subtitle); font-weight: var(--ui-font-weight-heading); overflow-wrap: anywhere; }
.notice-kind-chip { flex-shrink: 0; padding: var(--ui-space-1) var(--ui-space-3); border: var(--ui-control-border); border-radius: var(--ui-control-radius); background: var(--ui-control-subtle-bg); font-size: var(--ui-text-sm); }
.notice-kind-chip-unread { background: var(--ui-color-danger-bg); color: var(--ui-color-danger-fg); }
.notice-card-copy { margin-top: var(--ui-space-3); font-size: var(--ui-text-label); line-height: var(--ui-line-height-body); overflow-wrap: anywhere; }
.notice-card-bottom { margin-top: var(--ui-space-4); }
.notice-card-time,.notice-card-action { font-size: var(--ui-text-sm); }
.notice-empty { margin-top: var(--ui-space-4); padding: var(--ui-card-padding); border: var(--ui-panel-border); border-radius: var(--ui-card-radius); background: var(--ui-card-bg); font-size: var(--ui-text-body); line-height: var(--ui-line-height-body); }
.notice-summary { gap: var(--ui-space-3); margin: var(--ui-space-5) 0 0; font-size: var(--ui-text-sm); }
/* A single card groups notifications; each native row owns its tap target. */
.notice-list { gap: 0; padding: 0 var(--ui-card-padding); border-radius: var(--ui-card-radius); background: var(--ui-card-bg); box-shadow: var(--ui-card-shadow); overflow: hidden; }
.notice-item-shell { padding: var(--ui-space-6) 0; }
.notice-item-shell + .notice-item-shell { border-top: var(--ui-list-divider); }
.notice-item-shell--pressed { background: var(--ui-control-subtle-bg); }
.notice-card-action { display: flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-min-height); color: var(--ui-color-text-secondary); }
.notice-card-bottom { align-items: center; }
.notice-card-time { min-width: 0; line-height: var(--ui-line-height-body); }
.notice-kind-chip { border: 0; }
.notice-card-copy,.notice-card-time,.notice-card-action,.notice-summary,.notice-kind-chip:not(.notice-kind-chip-unread) { color: var(--ui-color-text-secondary); }
/* #endif */
</style>
