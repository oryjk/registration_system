<script setup lang="ts">
// #ifdef MP-WEIXIN
import AppIcon from "@/components/ui/AppIcon.vue";
import { formatTeamActivityMeta, formatTeamCreatedDate } from "./teamDirectoryMeta";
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
    <view v-if="!inactive" class="mp-directory">
      <view class="mp-search-zone">
        <view class="search-row">
          <view class="search-field">
            <AppIcon name="search" tone="muted" size="var(--ui-icon-md)" />
            <input :value="searchKeyword" class="search-input" placeholder="搜索球队名称" confirm-type="search" @input="updateSearchKeyword" @confirm="handleSearch" />
          </view>
          <view class="search-action">
            <button
              class="mp-search-btn"
              :class="{ 'mp-search-btn--disabled': searching }"
              hover-class="mp-search-btn--pressed"
              :disabled="searching"
              @tap="handleSearch"
            >
              {{ searching ? "搜索中" : "搜索" }}
            </button>
          </view>
        </view>
        <view v-if="showCreateEntry" class="mp-create-inline" hover-class="mp-pressed" @tap="emit('createTeam')">
          <text class="mp-create-inline__hint">没有找到想加入的球队？</text>
          <text class="mp-create-inline__link">创建自己的球队 ›</text>
        </view>
      </view>

      <view class="mp-section-bar">
        <text class="mp-section-bar__title">{{ safeKeyword ? "筛选结果" : "全部球队 · 按活跃度排序" }}</text>
        <text class="mp-section-bar__count">{{ searching ? "正在加载…" : hasSearched ? `共 ${safeResults.length} 支` : "" }}</text>
      </view>

      <view v-if="loadError" class="mp-error-bar" @tap="handleSearch">
        <text class="mp-error-bar__text">{{ loadError }}</text>
        <text class="mp-error-bar__retry">点击重试</text>
      </view>

      <view v-if="safeResults.length" class="mp-team-list">
        <view
          v-for="team in safeResults"
          :key="team.id"
          class="mp-team-row"
          :class="{ 'mp-team-row--active': selectedTeam?.id === team.id }"
          hover-class="mp-team-row--pressed"
          @tap="handleSelectTeam(team)"
        >
          <view class="mp-team-logo" :class="{ 'mp-team-logo--img': Boolean(team.logo_url) }">
            <image v-if="team.logo_url" class="mp-team-logo__img" :src="minioImageSrc(team.logo_url)" mode="aspectFit" />
            <text v-else class="mp-team-logo__char">{{ (team.name || "队").slice(0, 1) }}</text>
          </view>

          <view class="mp-team-copy">
            <view class="mp-team-title-line">
              <text class="mp-team-title">{{ team.name }}</text>
              <text v-if="safeJoinedIds.includes(team.id)" class="mp-team-joined">· 已加入</text>
            </view>
            <text class="mp-team-stats">{{ formatTeamActivityMeta(team) }}</text>
            <text v-if="formatTeamCreatedDate(team.created_at)" class="mp-team-date">{{ formatTeamCreatedDate(team.created_at) }}</text>
          </view>

          <view class="mp-team-tail">
            <view v-if="selectedTeam?.id === team.id" class="mp-team-check">
              <AppIcon name="check" size="22rpx" tone="inverse" />
            </view>
            <AppIcon v-else name="chevron-right" size="28rpx" tone="muted" />
          </view>
        </view>
      </view>

      <view v-else-if="!loadError" class="mp-empty-state">
        <text class="mp-empty-state__title">{{ searching ? "正在加载球队" : !hasSearched ? "球队列表待加载" : safeKeyword ? "没有找到匹配的球队" : "暂无可加入的球队" }}</text>
        <text class="mp-empty-state__copy">{{ searching ? "稍等一下，马上就好。" : safeKeyword ? "试试更短的关键词，或确认球队名称。" : "可以创建自己的球队，邀请球友一起加入。" }}</text>
      </view>
    </view>

    <view v-if="confirmationVisible && confirmation" class="mp-join-sticky-bar">
      <text class="mp-sticky-title">{{ confirmation.isMember ? "你已加入" : "加入" }} {{ confirmation.team.name }}</text>
      <text class="mp-sticky-note">{{ confirmation.isMember ? "你已经是该球队成员，可直接查看球队详情。" : confirmation.requiresPassword ? "该球队设置了入队密码，请向队长获取。" : "该球队开放加入，确认后即可成为队员。" }}</text>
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
      <view class="mp-sticky-action">
        <AppButton block :disabled="!canJoin" :loading="submitting" @click="handleJoin">
          {{ confirmation.isMember ? "查看球队" : submitting ? "加入中…" : "确认加入球队" }}
        </AppButton>
      </view>
    </view>
    <!-- #endif -->
    <!-- #ifndef MP-WEIXIN -->
    <view class="search-row">
      <view class="search-field">
        <view class="search-icon" aria-hidden="true" />
        <input :value="searchKeyword" class="search-input" placeholder="输入球队名称或关键词" confirm-type="search" @input="updateSearchKeyword" @confirm="handleSearch" />
      </view>
      <view class="search-action">
        <AppButton block size="sm" variant="lime" :loading="searching" :disabled="searching" @click="handleSearch">搜索</AppButton>
      </view>
    </view>
    <view class="results-heading"><text>搜索结果</text><text class="results-count">{{ searching ? '正在查找…' : hasSearched ? `${safeResults.length} 支球队` : '按名称查找' }}</text></view>
    <view v-if="safeResults.length" class="team-result-list ui-card-list">
      <view v-for="team in safeResults" :key="team.id" class="team-result-card ui-list-row" :class="{ 'team-result-card-active': selectedTeam?.id === team.id }" @tap="handleSelectTeam(team)">
        <image v-if="team.logo_url" class="team-logo" :src="minioImageSrc(team.logo_url)" mode="aspectFit" />
        <view v-else class="team-logo team-logo-fallback">{{ (team.name || '队').slice(0, 1) }}</view>
        <view class="team-result-copy">
          <text class="team-result-title">{{ team.name }}</text>
          <text class="team-result-meta"><text v-if="safeJoinedIds.includes(team.id)">已加入 · </text>{{ team.member_count }} 位队员<text v-if="team.trust_label"> · {{ team.trust_label }}</text></text>
        </view>
        <text class="ui-arrow-text team-result-action">{{ selectedTeam?.id === team.id ? '已选 ✓' : '选择 →' }}</text>
      </view>
    </view>
    <view v-else class="empty-box ui-card-panel">
      <text class="empty-title">{{ searching ? '正在查找球队' : hasSearched ? '没有找到匹配的球队' : '找到你的球队' }}</text>
      <text>{{ hasSearched ? '试试更短的关键词，或确认球队名称。' : '支持输入部分名称，选择球队后即可加入。' }}</text>
    </view>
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
/* 方案 A：通栏纯白原生极简流（去卡片嵌套、去彩色药丸、去信用分） */
.mp-directory {
  background: #ffffff;
}
.mp-pressed {
  opacity: 0.72;
}
.mp-search-zone {
  padding: 20rpx 32rpx 24rpx;
  background: #ffffff;
  border-bottom: 16rpx solid #f5f6f8;
}
.search-row {
  gap: 20rpx;
}
.search-field {
  gap: 14rpx;
  height: 76rpx;
  padding: 0 26rpx;
  border: 0;
  border-radius: 999rpx;
  background: #f4f5f7;
  box-shadow: none;
}
.search-input {
  font-size: 27rpx;
  color: #111827;
}
.search-action {
  width: auto;
  flex-shrink: 0;
}
.mp-search-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 76rpx;
  min-width: 120rpx;
  margin: 0;
  padding: 0 32rpx;
  border: 0;
  border-radius: 999rpx;
  background: #16b954;
  color: #ffffff;
  font-size: 27rpx;
  font-weight: 500;
  line-height: 1;
  box-sizing: border-box;
}
.mp-search-btn::after {
  border: 0;
}
.mp-search-btn--pressed {
  opacity: 0.86;
}
.mp-search-btn--disabled {
  opacity: 0.6;
}
.mp-create-inline {
  margin-top: 20rpx;
  padding: 12rpx 4rpx 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.mp-create-inline__hint {
  font-size: 26rpx;
  color: #6b7280;
}
.mp-create-inline__link {
  font-size: 26rpx;
  font-weight: 500;
  color: #16b954;
}
.mp-section-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 32rpx 14rpx;
  background: #ffffff;
}
.mp-section-bar__title {
  font-size: 26rpx;
  font-weight: 600;
  color: #6b7280;
}
.mp-section-bar__count {
  font-size: 24rpx;
  color: #9ca3af;
}
.mp-error-bar {
  margin: 0 32rpx 20rpx;
  padding: 20rpx 24rpx;
  border-radius: 16rpx;
  background: #fef2f2;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.mp-error-bar__text {
  font-size: 25rpx;
  color: #b91c1c;
}
.mp-error-bar__retry {
  font-size: 25rpx;
  font-weight: 600;
  color: #b91c1c;
  flex-shrink: 0;
}
.mp-team-list {
  background: #ffffff;
}
.mp-team-row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 26rpx 32rpx;
  background: #ffffff;
}
.mp-team-row::after {
  content: "";
  position: absolute;
  left: 144rpx;
  right: 32rpx;
  bottom: 0;
  height: 1rpx;
  background: #eef1f5;
}
.mp-team-row:last-child::after {
  display: none;
}
.mp-team-row--active {
  background: #f4fbf6;
}
.mp-team-row--pressed {
  background: #f8fafc;
}
.mp-team-logo {
  width: 88rpx;
  height: 88rpx;
  border-radius: 20rpx;
  background: #f3f4f6;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
  box-sizing: border-box;
}
.mp-team-logo--img {
  background: #ffffff;
  border: 1rpx solid #eceef2;
}
.mp-team-logo__img {
  width: 100%;
  height: 100%;
  display: block;
}
.mp-team-logo__char {
  color: #374151;
  font-size: 34rpx;
  font-weight: 600;
  line-height: 1;
}
.mp-team-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.mp-team-title-line {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
  min-width: 0;
}
.mp-team-title {
  color: #111827;
  font-size: 31rpx;
  font-weight: 600;
  line-height: 1.32;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mp-team-joined {
  flex-shrink: 0;
  color: #16a34a;
  font-size: 23rpx;
  font-weight: 500;
}
.mp-team-stats {
  margin-top: 6rpx;
  color: #4b5563;
  font-size: 26rpx;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}
.mp-team-date {
  margin-top: 4rpx;
  color: #9ca3af;
  font-size: 23rpx;
  line-height: 1.35;
  font-variant-numeric: tabular-nums;
}
.mp-team-tail {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-shrink: 0;
}
.mp-team-check {
  width: 36rpx;
  height: 36rpx;
  border-radius: 999rpx;
  background: #16b954;
  display: flex;
  align-items: center;
  justify-content: center;
}
.mp-empty-state {
  padding: 96rpx 48rpx;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.mp-empty-state__title {
  color: #111827;
  font-size: 30rpx;
  font-weight: 600;
}
.mp-empty-state__copy {
  color: #6b7280;
  font-size: 26rpx;
  line-height: 1.5;
}
.mp-join-sticky-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 40;
  padding: 24rpx 32rpx calc(28rpx + env(safe-area-inset-bottom, 0px));
  background: #ffffff;
  border-top: 1rpx solid #eaedf2;
  box-shadow: 0 -8rpx 30rpx rgba(15, 23, 42, 0.06);
  box-sizing: border-box;
}
.mp-sticky-title {
  display: block;
  color: #111827;
  font-size: 29rpx;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.mp-sticky-note {
  display: block;
  margin-top: 6rpx;
  color: #6b7280;
  font-size: 24rpx;
  line-height: 1.45;
}
.password-input {
  width: 100%;
  box-sizing: border-box;
  margin-top: 20rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
  height: 84rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 18rpx;
  background: #f8fafc;
}
.mp-sticky-action {
  margin-top: 22rpx;
}
/* #endif */
</style>
