<script setup lang="ts">
// #ifdef MP-WEIXIN
import AppIcon from "@/components/ui/AppIcon.vue";
// #endif
import { computed } from "vue";
import { useMinioImages } from "@/composables/useMinioImages";
import AppButton from "@/components/ui/AppButton.vue";
import type { BackendTeamSummary } from "@/types/backend";

const { minioImageSrc } = useMinioImages();

const props = withDefaults(defineProps<{
  searchKeyword?: string;
  searching?: boolean;
  hasSearched?: boolean;
  loadError?: string;
  showCreateEntry?: boolean;
  inactive?: boolean;
  searchResults?: BackendTeamSummary[];
  selectedTeam?: BackendTeamSummary | null;
  selectedTeamIsMember?: boolean;
  joinedTeamIds?: number[];
  selectedTeamRequiresPassword?: boolean;
  joinPassword?: string;
  canJoin?: boolean;
  submitting?: boolean;
}>(), {
  searchKeyword: "",
  searching: false,
  hasSearched: false,
  loadError: "",
  showCreateEntry: false,
  inactive: false,
  searchResults: () => [],
  selectedTeam: null,
  selectedTeamIsMember: false,
  joinedTeamIds: () => [],
  selectedTeamRequiresPassword: false,
  joinPassword: "",
  canJoin: false,
  submitting: false,
});

const safeKeyword = computed(() => (props.searchKeyword ?? "").trim());
const safeResults = computed(() => (Array.isArray(props.searchResults) ? props.searchResults : []));
const safeJoinedIds = computed(() => (Array.isArray(props.joinedTeamIds) ? props.joinedTeamIds : []));

const confirmation = computed(() =>
  props.selectedTeam && !props.inactive
    ? {
        team: props.selectedTeam,
        isMember: props.selectedTeamIsMember,
        requiresPassword: props.selectedTeamRequiresPassword,
      }
    : null,
);
const confirmationVisible = computed(() => Boolean(confirmation.value));

const emit = defineEmits<{
  (event: "update:searchKeyword", value: string): void;
  (event: "update:joinPassword", value: string): void;
  (event: "search"): void;
  (event: "selectTeam", team: BackendTeamSummary): void;
  (event: "join"): void;
  (event: "createTeam"): void;
}>();

function updateSearchKeyword(event: Event) {
  const detail = event as Event & { detail?: { value?: string } };
  emit("update:searchKeyword", detail.detail?.value ?? "");
}

function updateJoinPassword(event: Event) {
  const detail = event as Event & { detail?: { value?: string } };
  emit("update:joinPassword", detail.detail?.value ?? "");
}

function handleSearch() {
  emit("search");
}

function handleSelectTeam(team: BackendTeamSummary) {
  emit("selectTeam", team);
}

function handleJoin() {
  emit("join");
}
</script>

<template>
  <view class="join-search">
    <!-- #ifdef MP-WEIXIN -->
    <view v-if="!inactive" class="join-directory">
    <!-- #endif -->
    <view class="search-row">
      <view class="search-field">
        <!-- #ifdef MP-WEIXIN -->
        <AppIcon name="search" tone="muted" size="var(--ui-icon-md)" />
        <!-- #endif -->
        <!-- #ifndef MP-WEIXIN -->
        <view class="search-icon" aria-hidden="true" />
        <!-- #endif -->
        <input :value="searchKeyword" class="search-input" placeholder="输入球队名称或关键词" confirm-type="search" @input="updateSearchKeyword" @confirm="handleSearch" />
      </view>
      <view class="search-action">
        <!-- #ifdef MP-WEIXIN -->
        <button
          class="mp-search-btn"
          :class="{ 'mp-search-btn--disabled': searching }"
          hover-class="mp-search-btn--pressed"
          :disabled="searching"
          @tap="handleSearch"
        >
          {{ searching ? "搜索中" : "搜索" }}
        </button>
        <!-- #endif -->
        <!-- #ifndef MP-WEIXIN -->
        <AppButton block size="sm" variant="lime" :loading="searching" :disabled="searching" @click="handleSearch">搜索</AppButton>
        <!-- #endif -->
      </view>
    </view>
    <!-- #ifdef MP-WEIXIN -->
    <view v-if="showCreateEntry" class="directory-create-entry">
      <AppButton variant="secondary" block @click="emit('createTeam')">没有找到？创建自己的球队</AppButton>
    </view>
    <view class="results-heading"><text>{{ safeKeyword ? '筛选结果' : '全部球队' }}</text><text class="results-count">{{ searching ? '正在加载…' : hasSearched ? `${safeResults.length} 支球队` : '' }}</text></view>
    <view v-if="loadError" class="directory-error ui-soft-panel" @tap="handleSearch"><text>{{ loadError }}</text><text>点击重试</text></view>
    <!-- #endif -->
    <!-- #ifndef MP-WEIXIN -->
    <view class="results-heading"><text>搜索结果</text><text class="results-count">{{ searching ? '正在查找…' : hasSearched ? `${safeResults.length} 支球队` : '按名称查找' }}</text></view>
    <!-- #endif -->
    <view v-if="safeResults.length" class="team-result-list ui-card-list">
      <view v-for="team in safeResults" :key="team.id" class="team-result-card ui-list-row" :class="{ 'team-result-card-active': selectedTeam?.id === team.id }" @tap="handleSelectTeam(team)">
        <image v-if="team.logo_url" class="team-logo" :src="minioImageSrc(team.logo_url)" mode="aspectFit" />
        <view v-else class="team-logo team-logo-fallback">{{ (team.name || '队').slice(0, 1) }}</view>
        <view class="team-result-copy">
          <text class="team-result-title">{{ team.name }}</text>
          <text class="team-result-meta"><text v-if="safeJoinedIds.includes(team.id)">已加入 · </text>{{ team.member_count }} 位队员<text v-if="team.trust_label"> · {{ team.trust_label }}</text></text>
        </view>
        <!-- #ifdef MP-WEIXIN -->
        <view class="team-result-choice">
          <text v-if="selectedTeam?.id === team.id" class="team-result-action">已选</text>
          <AppIcon :name="selectedTeam?.id === team.id ? 'circle-check' : 'chevron-right'" :tone="selectedTeam?.id === team.id ? 'default' : 'muted'" />
        </view>
        <!-- #endif -->
        <!-- #ifndef MP-WEIXIN -->
        <text class="ui-arrow-text team-result-action">{{ selectedTeam?.id === team.id ? '已选 ✓' : '选择 →' }}</text>
        <!-- #endif -->
      </view>
    </view>
    <!-- #ifdef MP-WEIXIN -->
    <view v-else-if="!loadError" class="empty-box ui-card-panel">
      <text class="empty-title">{{ searching ? '正在加载球队' : !hasSearched ? '球队列表待加载' : safeKeyword ? '没有找到匹配的球队' : '暂无可加入的球队' }}</text>
      <text>{{ searching ? '稍等一下，马上就好。' : safeKeyword ? '试试更短的关键词，或确认球队名称。' : '可以创建自己的球队，邀请球友一起加入。' }}</text>
    </view>
    <!-- #endif -->
    <!-- #ifndef MP-WEIXIN -->
    <view v-else class="empty-box ui-card-panel">
      <text class="empty-title">{{ searching ? '正在查找球队' : hasSearched ? '没有找到匹配的球队' : '找到你的球队' }}</text>
      <text>{{ hasSearched ? '试试更短的关键词，或确认球队名称。' : '支持输入部分名称，选择球队后即可加入。' }}</text>
    </view>
    <!-- #endif -->
    <!-- #ifdef MP-WEIXIN -->
    </view>
    <view v-if="confirmationVisible && confirmation" class="mp-join-sticky-bar">
      <view class="join-panel ui-card-panel">
        <text class="join-panel-title">{{ confirmation.isMember ? '你已加入' : '加入' }} {{ confirmation.team.name }}</text>
        <text class="join-panel-note">{{ confirmation.isMember ? '你已经是该球队成员，可直接查看球队详情。' : confirmation.requiresPassword ? '该球队设置了入队密码，请向队长获取。' : '该球队开放加入，确认后即可成为队员。' }}</text>
        <input
          v-if="confirmation.requiresPassword && !confirmation.isMember"
          :value="joinPassword"
          class="password-input"
          placeholder="请输入入队密码"
          password
          :adjust-position="true"
          :cursor-spacing="120"
          @input="updateJoinPassword"
        />
        <view class="join-action">
          <AppButton block :disabled="!canJoin" :loading="submitting" @click="handleJoin">
            {{ confirmation.isMember ? '查看球队' : submitting ? '加入中…' : '确认加入球队' }}
          </AppButton>
        </view>
      </view>
    </view>
    <!-- #endif -->
    <!-- #ifndef MP-WEIXIN -->
    <view v-if="confirmation" class="join-panel ui-card-panel">
      <text class="join-panel-title">{{ confirmation.isMember ? '你已加入' : '加入' }} {{ confirmation.team.name }}</text>
      <text class="join-panel-note">{{ confirmation.isMember ? '你已经是该球队成员，可直接查看球队详情。' : confirmation.requiresPassword ? '该球队设置了入队密码，请向队长获取。' : '该球队开放加入，确认后即可成为队员。' }}</text>
      <input v-if="confirmation.requiresPassword && !confirmation.isMember" :value="joinPassword" class="password-input" :disabled="!confirmationVisible" placeholder="请输入入队密码" password @input="updateJoinPassword" />
      <view class="join-action"><AppButton block :disabled="!confirmationVisible || !canJoin" :loading="submitting" @click="handleJoin">{{ confirmation.isMember ? '查看球队 →' : submitting ? '加入中…' : '确认加入球队' }}</AppButton></view>
    </view>
    <!-- #endif -->
  </view>
</template>

<style scoped>
@import "@/styles/list-surfaces.css";
.search-row { display:flex; align-items:center; gap:12rpx; }
.search-field { display:flex; align-items:center; flex:1; min-width:0; gap:12rpx; height:88rpx; padding:0 20rpx; border:var(--ui-border-default); border-radius:var(--ui-radius-button); background:var(--ui-color-surface); box-sizing:border-box; }
.search-icon { position:relative; width:24rpx; height:24rpx; margin-right:6rpx; flex-shrink:0; border:3rpx solid var(--ui-color-text-muted); border-radius:50%; box-sizing:border-box; }
.search-icon::after { content:""; position:absolute; width:12rpx; height:3rpx; right:-9rpx; bottom:-4rpx; transform:rotate(45deg); background:var(--ui-color-text-muted); border-radius:3rpx; }
.search-input { flex:1; min-width:0; height:100%; font-size:26rpx; color:var(--ui-color-text); }
.search-action { width:136rpx; flex-shrink:0; display:flex; flex-direction:column; align-items:stretch; --ui-button-height-sm:88rpx; }
.results-heading { display:flex; align-items:center; justify-content:space-between; margin:32rpx 0 16rpx; color:var(--ui-color-text); font-size:28rpx; font-weight:600; }
.results-count { font-size:22rpx; font-weight:400; color:var(--ui-color-text-muted); }
.team-result-list { display:flex; flex-direction:column; gap:14rpx; }
.team-result-card { display:flex; align-items:center; gap:16rpx; padding:24rpx 20rpx; border:var(--ui-border-default); border-radius:var(--ui-radius-card); background:var(--ui-color-surface); }
.team-result-card-active { border-color:var(--ui-color-accent); background:var(--ui-color-accent-soft); }
.team-logo { width:76rpx; height:76rpx; flex-shrink:0; border-radius:var(--ui-radius-button); }
.team-logo-fallback { display:flex; align-items:center; justify-content:center; background:var(--ui-color-neutral-bg); color:var(--ui-color-text); font-size:32rpx; font-weight:600; }
.team-result-copy { flex:1; min-width:0; }
.team-result-title { display:block; font-size:28rpx; font-weight:600; color:var(--ui-color-text); line-height:1.4; overflow-wrap:anywhere; }
.team-result-meta { display:block; margin-top:6rpx; font-size:22rpx; color:var(--ui-color-text-muted); line-height:1.5; }
.team-result-action { flex-shrink:0; color:var(--ui-color-accent-deep); font-size:24rpx; font-weight:600; }
.empty-box {
  /* #ifndef MP-WEIXIN */
  padding:44rpx 24rpx; border-radius:var(--ui-radius-card); background:var(--ui-color-neutral-bg);
  /* #endif */
  text-align:center; color:var(--ui-color-text-muted); font-size:24rpx; line-height:1.6;
}
.empty-title { display:block; margin-bottom:10rpx; font-size:28rpx; font-weight:600; color:var(--ui-color-text); }
.join-panel {
  margin-top:24rpx;
  /* #ifndef MP-WEIXIN */
  padding:24rpx; border:var(--ui-border-default); border-radius:var(--ui-radius-card); background:var(--ui-color-surface);
  /* #endif */
}
.join-panel-title { display:block; font-size:28rpx; font-weight:600; color:var(--ui-color-text); }
.join-panel-note { display:block; margin-top:10rpx; font-size:24rpx; color:var(--ui-color-text-muted); line-height:1.5; }
.password-input { margin-top:20rpx; height:84rpx; padding:0 20rpx; border:var(--ui-border-default); border-radius:var(--ui-radius-button); font-size:26rpx; color:var(--ui-color-text); }
.join-action { margin-top:24rpx; display:flex; flex-direction:column; align-items:stretch; }

/* #ifdef MP-WEIXIN */
/* 微信端复用统一排版尺度；H5 保留原有样式。 */
.directory-create-entry { display: flex; flex-direction: column; align-items: stretch; margin-top: var(--ui-space-4); }
.directory-error { display: flex; flex-direction: column; gap: var(--ui-space-2); margin-bottom: var(--ui-space-4); font-size: var(--ui-text-body); color: var(--ui-color-danger-fg); }
.search-row { gap: 16rpx; }
.search-field {
  gap: 12rpx;
  height: 78rpx;
  padding: 0 22rpx;
  border: 2rpx solid rgba(120, 134, 210, 0.16);
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 6rpx 20rpx rgba(30, 41, 82, 0.05);
}
.search-icon { margin-right: var(--ui-space-1); }
.search-input { font-size: 26rpx; color: #1b2234; }
.results-heading { margin: var(--ui-space-8) 0 var(--ui-space-4); font-size: var(--ui-text-subtitle); font-weight: var(--ui-font-weight-heading); }
.results-count { font-size: var(--ui-text-sm); font-weight: var(--ui-font-weight-body); }
.team-result-list { gap: 0; }
.team-result-card { gap: var(--ui-list-row-gap); padding: var(--ui-list-row-padding) 0; border: var(--ui-panel-border); border-radius: var(--ui-panel-radius); background: transparent; }
.team-logo-fallback { font-size: var(--ui-text-title); font-weight: var(--ui-font-weight-heading); }
.team-result-title { font-size: var(--ui-text-subtitle); font-weight: var(--ui-font-weight-heading); line-height: var(--ui-line-height-tight); }
.team-result-meta { margin-top: var(--ui-space-1); font-size: var(--ui-text-sm); line-height: var(--ui-line-height-body); }
.team-result-action { font-size: var(--ui-text-body); font-weight: var(--ui-font-weight-heading); }
.empty-box { font-size: var(--ui-text-body); line-height: var(--ui-line-height-body); }
.empty-title { margin-bottom: var(--ui-space-2); font-size: var(--ui-text-subtitle); font-weight: var(--ui-font-weight-heading); }
.join-panel { margin-top: 0; }
.join-panel-title { font-size: var(--ui-text-subtitle); font-weight: var(--ui-font-weight-heading); overflow-wrap: anywhere; }
.join-panel-note { margin-top: var(--ui-space-2); font-size: var(--ui-text-body); line-height: var(--ui-line-height-body); }
.password-input { width: 100%; box-sizing: border-box; margin-top: var(--ui-space-5); padding: 0 var(--ui-input-padding); font-size: var(--ui-text-label); height: var(--ui-input-height); border: var(--ui-input-border); border-radius: var(--ui-input-radius); background: var(--ui-color-surface); }
.join-action { margin-top: var(--ui-space-6); }
.search-action { width: auto; flex-shrink: 0; }
.mp-search-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 78rpx;
  min-width: 124rpx;
  margin: 0;
  padding: 0 32rpx;
  border: 0;
  border-radius: 999rpx;
  background: #16b954;
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1;
  box-shadow: 0 6rpx 16rpx rgba(22, 185, 84, 0.24);
  box-sizing: border-box;
}
.mp-search-btn::after { border: 0; }
.mp-search-btn--pressed { opacity: 0.86; }
.mp-search-btn--disabled { opacity: 0.6; }
.team-result-card + .team-result-card { border-top: var(--ui-list-divider); }
.team-result-card-active { background: var(--ui-control-selected-bg); }
/* #endif */

/* #ifdef MP-WEIXIN */
.results-count, .team-result-meta, .join-panel-note { color: var(--ui-color-text-secondary); }
.team-result-choice { display: flex; align-items: center; justify-content: flex-end; gap: var(--ui-space-2); flex-shrink: 0; min-width: var(--ui-control-min-height); min-height: var(--ui-control-min-height); }
.team-result-action { color: var(--ui-color-text); font-size: var(--ui-text-sm); font-weight: var(--ui-font-weight-medium); }
.team-logo { width: var(--ui-avatar-size-lg); height: var(--ui-avatar-size-lg); border-radius: var(--ui-radius-button); }
.team-result-card-active { border-radius: var(--ui-radius-button); }
.team-result-card-active .team-result-title { color: var(--ui-color-text); }
.empty-box { color: var(--ui-color-text-secondary); }
.mp-join-sticky-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 40;
  padding: 20rpx 28rpx calc(24rpx + env(safe-area-inset-bottom, 0px));
  background: rgba(244, 246, 251, 0.96);
  box-shadow: 0 -10rpx 32rpx rgba(15, 23, 42, 0.08);
  box-sizing: border-box;
}
/* #endif */
</style>
