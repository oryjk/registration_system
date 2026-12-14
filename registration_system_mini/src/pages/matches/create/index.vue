<script setup lang="ts">
import { useMinioImages } from "@/composables/useMinioImages";
import { beijingDateParts, beijingTodayAt, formatTimeLabel, pad, parseDateValue } from "@/utils/datetime";
import { usePageRefresh } from "@/composables/usePageRefresh";
import { useAccentTheme } from "@/stores/theme";
import { computed, reactive, ref, watch } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import AppTabHeader from "@/components/AppTabHeader.vue";
import type { DailyWeatherDisplay } from "@/utils/weatherDisplay";
// #ifdef MP-WEIXIN
import KitPieceIcons from "../components/KitPieceIcons.vue";
import { getMatchPublicationModeLabel } from "@/utils/matchPublicationMode";
import type { AppDailyWeatherItem } from "@/api/weather";
import {
  fetchCachedDailyWeather,
  indexDailyWeather,
  isValidWeatherCoordinates,
  weatherGridCacheKey,
} from "@/utils/weatherDisplay";
// #endif
import MatchPublishForm from "./components/MatchPublishForm.vue";
import AppButton from "@/components/ui/AppButton.vue";
import StickyActionBar from "@/components/ui/StickyActionBar.vue";
import AppSurface from "@/components/ui/AppSurface.vue";
import type { MatchPublishFormModel } from "./components/matchPublishFormModel";
import { createMatch, getMatchDetail, updateMyMatch } from "@/api/match";
import { useVenuePicker } from "@/composables/useVenuePicker";
import VenuePickerSheet from "@/components/VenuePickerSheet.vue";
import { openVenueLocation } from "@/utils/venueLocation";
import { readVenueMatchPreset, type VenueMatchPreset } from "@/utils/venueMatchPreset";
import { preloadMiniReviewStatus, useMiniReviewStatus } from "@/stores/miniReview";
import { useTeamContext } from "@/stores/teamContext";
import { getCustomNavMetrics } from "@/utils/customNav";
import { buildCreateMatchPayload } from "./createMatchPayload";

const { minioImageSrc } = useMinioImages();

const { themePageStyle } = useAccentTheme();

const { currentTeam, ensureSessionReady, refreshSessionContext } = useTeamContext();
const { shouldHideCreationEntrances } = useMiniReviewStatus();
const navMetrics = getCustomNavMetrics();

const submitting = ref(false);
const editId = ref("");
const editReady = ref(false);
const allowedPublicationModes = ref<MatchPublishFormModel["publicationMode"][]>();
const originalMode = ref<MatchPublishFormModel["publicationMode"]>();
const originalPaymentMode = ref<"prepaid" | "postpaid">("postpaid");
let initialVenue: VenueMatchPreset | null = null;
onLoad(query => {
  editId.value = String(query?.editId || "");
  initialVenue = readVenueMatchPreset(query);
});
async function loadEditForm() {
  if (!editId.value || editReady.value) return;
  const detail = await getMatchDetail(editId.value);
  const m = detail.match;
  if (m.host_team_id !== currentTeam.value?.id) throw new Error("请切换到发布球队后修改比赛");
  originalMode.value = m.publication_mode;
  allowedPublicationModes.value = m.publication_mode === "online_team" && m.opponent_state === "recruiting" && !m.away_team_id
    ? ["online_team", "offline_confirmed", "online_individual"] : [m.publication_mode];
  originalPaymentMode.value = m.payment_mode || "postpaid";
  Object.assign(form, {
    name: m.name, location: m.location, locationLatitude: m.location_latitude ?? null,
    locationLongitude: m.location_longitude ?? null,
    holdingDate: parseDateValue(m.start_time).getTime(), matchEndTime: parseDateValue(m.end_time).getTime(),
    opposing: m.opponent_name || "", description: m.description || "",
    playersPerTeam: m.players_per_team,
    hostCapacityLimit: detail.groups.find(g => g.kind === "host_team")?.max_players ?? "",
    color: m.host_color || "",
    shortsColor: m.host_shorts_color || "",
    socksColor: m.host_socks_color || "",
    opposingColor: m.away_color || "",
    opposingShortsColor: m.away_shorts_color || "",
    opposingSocksColor: m.away_socks_color || "",
    publicationMode: m.publication_mode,
    feeType: m.fee_type || ((m.fee_per_person_cents ?? 0) > 0 ? "fixed_amount" : m.is_free ? "free" : "offline_aa"),
    feePerPerson: (m.fee_per_person_cents ?? 0) / 100,
  });
  editReady.value = true;
}
const reviewGateReady = ref(false);
const form = reactive<MatchPublishFormModel>({
  name: "",
  location: "",
  locationLatitude: null as number | null,
  locationLongitude: null as number | null,
  holdingDate: 0,
  matchEndTime: 0,
  opposing: "",
  description: "",
  playersPerTeam: "" as string | number,
  hostCapacityLimit: "" as string | number,
  color: "#FFFFFF",
  shortsColor: "",
  socksColor: "",
  opposingColor: "#2F6BFF",
  opposingShortsColor: "",
  opposingSocksColor: "",
  publicationMode: "offline_confirmed",
  activityMatchKind: "external",
  enableCheckIn: false,
  checkInRadiusMeters: 200,
  openMinutesBefore: 60,
  closeMinutesAfter: 45,
});

function normalizeToMinute(timestamp: number) {
  return Math.floor(timestamp / 60_000) * 60_000;
}

const timeValid = computed(() => {
  if (!form.holdingDate || !form.matchEndTime) return false;
  if (form.holdingDate >= form.matchEndTime) return false;
  return true;
});

const timeValidMessage = computed(() => {
  if (!form.holdingDate || !form.matchEndTime) return "请选择比赛日期和开始结束时间";
  if (form.holdingDate >= form.matchEndTime) return "比赛结束时间应晚于比赛开始时间";
  return "";
});

const canSubmit = computed(
  () =>
    (!editId.value || editReady.value) &&
    !!currentTeam.value &&
    currentTeam.value.canManageTeam &&
    !!form.name.trim() &&
    !!form.location.trim() &&
    (form.publicationMode !== "offline_confirmed" || !!form.opposing.trim()) &&
    Number(form.playersPerTeam) > 0 &&
    form.holdingDate > 0 &&
    form.matchEndTime > 0 &&
    timeValid.value,
);

const pageStyle = computed(() => ({
  paddingTop: `${navMetrics.pageTopPadding + 8}px`,
}));

// #ifdef MP-WEIXIN
const dailyWeatherItems = ref<AppDailyWeatherItem[]>([]);
let weatherLoadVersion = 0;

const weatherCoords = computed(() =>
  isValidWeatherCoordinates(form.locationLatitude, form.locationLongitude)
    ? { latitude: form.locationLatitude as number, longitude: form.locationLongitude as number }
    : null,
);
// #endif

const weatherByDate = computed<Record<string, DailyWeatherDisplay>>(() => {
  // #ifdef MP-WEIXIN
  return indexDailyWeather(dailyWeatherItems.value);
  // #endif
  // #ifndef MP-WEIXIN
  return {};
  // #endif
});

// #ifdef MP-WEIXIN
async function loadScheduleWeather() {
  const version = ++weatherLoadVersion;
  try {
    const days = await fetchCachedDailyWeather({ coords: weatherCoords.value, days: 7 });
    if (version !== weatherLoadVersion) return;
    dailyWeatherItems.value = days;
  } catch {
    if (version !== weatherLoadVersion) return;
    // 日期卡天气为增强信息，加载失败静默降级，不阻塞创建比赛表单。
  }
}

watch(
  () => weatherGridCacheKey(weatherCoords.value),
  (nextKey, prevKey) => {
    if (!reviewGateReady.value || nextKey === prevKey) return;
    void loadScheduleWeather();
  },
);

const liveMatchSummary = computed(() => {
  const parts: string[] = [];
  const modeLabel = getMatchPublicationModeLabel(form.publicationMode);
  if (modeLabel) parts.push(modeLabel);
  const players = Number(form.playersPerTeam);
  if (players > 0) parts.push(`${players}人制`);
  if (form.holdingDate > 0) {
    const d = beijingDateParts(form.holdingDate);
    parts.push(`${pad(d.month)}-${pad(d.day)} ${formatTimeLabel(form.holdingDate)}`);
  }
  return parts.join(" · ") || "完善下方信息即可发布比赛";
});
// #endif

function defaultMatchDateTime() {
  return beijingTodayAt(20);
}

function defaultMatchEndDateTime(holdingDate: number) {
  return normalizeToMinute(holdingDate + 2 * 60 * 60 * 1000);
}

function initDefaultForm() {
  const defaultHoldingDate = defaultMatchDateTime();
  form.name = "";
  form.location = "";
  form.locationLatitude = null;
  form.locationLongitude = null;
  form.holdingDate = defaultHoldingDate;
  form.matchEndTime = defaultMatchEndDateTime(defaultHoldingDate);
  form.opposing = "";
  form.description = "";
  form.playersPerTeam = 8;
  form.hostCapacityLimit = "";
  form.color = "#FFFFFF";
  form.shortsColor = "";
  form.socksColor = "";
  form.opposingColor = "#2F6BFF";
  form.opposingShortsColor = "";
  form.opposingSocksColor = "";
  form.publicationMode = "offline_confirmed";
  form.feeType = undefined;
  form.feePerPerson = "";
  form.activityMatchKind = "external";
  form.enableCheckIn = false;
  form.checkInRadiusMeters = 200;
  form.openMinutesBefore = 60;
  form.closeMinutesAfter = 45;
}

function handleLocationInput() {
  form.locationLatitude = null;
  form.locationLongitude = null;
}

const venuePicker = useVenuePicker(form);
const { visible: venuePickerVisible, suggestions: venueSuggestions, loading: venueSuggestionsLoading } = venuePicker;

async function guardReviewMode() {
  await preloadMiniReviewStatus();
  if (!shouldHideCreationEntrances.value) return false;

  uni.showToast({
    title: "审核状态下暂不开放创建比赛",
    icon: "none",
  });
  setTimeout(() => {
    uni.navigateBack({
      fail: () => {
        uni.switchTab({ url: "/pages/home/index" });
      },
    });
  }, 120);
  return true;
}

async function handleSubmit() {
  if (!editId.value && await guardReviewMode()) return;

  if (!currentTeam.value || !currentTeam.value.canManageTeam) {
    uni.showToast({
      title: "只有队长或领队可以创建比赛",
      icon: "none",
    });
    return;
  }

  if (!canSubmit.value || submitting.value) {
    uni.showToast({
      title:
        !timeValid.value
            ? timeValidMessage.value
            : "请先补全比赛信息",
      icon: "none",
    });
    return;
  }

  submitting.value = true;
  try {
    const payload = buildCreateMatchPayload(form, currentTeam.value);
    const detail = editId.value ? await updateMyMatch(editId.value, {
      ...payload,
      description: form.description.trim(),
      opponent_name: form.opposing.trim(),
      host_color: form.color.trim(),
      host_shorts_color: (form.shortsColor ?? "").trim(),
      host_socks_color: (form.socksColor ?? "").trim(),
      away_color: form.opposingColor.trim(),
      away_shorts_color: (form.opposingShortsColor ?? "").trim(),
      away_socks_color: (form.opposingSocksColor ?? "").trim(),
      publication_mode: form.publicationMode === originalMode.value ? undefined : form.publicationMode,
      payment_mode: form.feeType === "fixed_amount" ? originalPaymentMode.value : "postpaid",
      max_players: payload.host_capacity_limit,
    }) : await createMatch(payload);
    uni.$emit("home:data-may-changed");
    const hostGroupId = detail.groups.find((group) => group.team_id === currentTeam.value?.id)?.id ?? detail.groups[0]?.id;
    uni.showToast({
      title: editId.value ? "修改已保存" : "比赛已创建",
      icon: "none",
    });
    uni.redirectTo({
      url: `/pages/matches/detail?id=${detail.match.id}${hostGroupId ? `&groupId=${hostGroupId}` : ""}`,
    });
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : "创建比赛失败",
      icon: "none",
    });
  } finally {
    submitting.value = false;
  }
}

onShow(async () => {
  // 从地图选点等原生页返回会再次触发 onShow；reviewGateReady 已置位时不再重建页面，
  // 否则 v-if 整页卸载重挂会把滚动位置重置回顶部。
  if (!reviewGateReady.value) {
    if (!editId.value && await guardReviewMode()) return;
    reviewGateReady.value = true;
  }
  // #ifdef MP-WEIXIN
  void loadScheduleWeather();
  // #endif
  await ensureSessionReady();
  if (editId.value) {
    try { await loadEditForm(); } catch (error) {
      uni.showToast({ title: error instanceof Error ? error.message : "加载比赛失败，请返回重试", icon: "none" });
    }
  } else if (!form.holdingDate) {
    initDefaultForm();
    if (initialVenue) Object.assign(form, initialVenue);
  }
});
usePageRefresh(() => refreshSessionContext());
</script>

<template>
  <page-meta :page-style="themePageStyle" />
  <view v-if="reviewGateReady" class="app-theme-scope ui-card-page create-match-page" :style="[themePageStyle, pageStyle]">
    <AppTabHeader :title="editId ? '修改比赛' : '创建比赛'" showBack />

    <view class="create-page-content">
      <!-- #ifdef MP-WEIXIN -->
      <view class="create-host-card">
        <view class="create-host-card__body">
          <view class="create-host-card__crest">
            <image
              v-if="currentTeam?.logoUrl"
              class="create-host-card__logo"
              :src="minioImageSrc(currentTeam.logoUrl)"
              mode="aspectFit"
            />
            <text v-else class="create-host-card__initial">{{ (currentTeam?.name || "队").slice(0, 1) }}</text>
          </view>

          <view class="create-host-card__main">
            <view class="create-host-card__title-row">
              <text class="create-host-card__team">{{ currentTeam?.name || "当前球队" }}</text>
              <view class="create-host-card__badge">
                <text class="create-host-card__badge-text">{{ editId ? "修改比赛" : "主队发起" }}</text>
              </view>
            </view>
            <text class="create-host-card__summary">{{ liveMatchSummary }}</text>
          </view>

          <view v-if="form.color || form.shortsColor || form.socksColor" class="create-host-card__kit">
            <KitPieceIcons
              :shirt-color="form.color"
              :shorts-color="form.shortsColor"
              :socks-color="form.socksColor"
              size="sm"
            />
          </view>
        </view>
      </view>
      <!-- #endif -->
      <!-- #ifndef MP-WEIXIN -->
      <AppSurface variant="outlined" custom-class="create-hero">
        <view class="create-hero__copy">
          <text class="create-hero-title">{{ currentTeam?.name || "当前球队" }}</text>
        </view>
        <view class="create-hero__mark">
          <image
            v-if="currentTeam?.logoUrl"
            class="create-hero__logo"
            :src="minioImageSrc(currentTeam.logoUrl)"
            mode="aspectFill"
          />
          <text v-else>{{ (currentTeam?.name || "队").slice(0, 1) }}</text>
        </view>
      </AppSurface>
      <!-- #endif -->

      <MatchPublishForm
        :model-value="form"
        mode="match"
        :show-check-in="false"
        :allowed-publication-modes="allowedPublicationModes"
        :time-valid-message="timeValidMessage"
        :weather-by-date="weatherByDate"
        @location-input="handleLocationInput"
        @choose-location="venuePicker.chooseLocation"
        @open-venue-picker="venuePicker.open"
      />
    </view>

    <VenuePickerSheet
      :visible="venuePickerVisible"
      :suggestions="venueSuggestions"
      :loading="venueSuggestionsLoading"
      :current-location="form.location"
      @close="venuePicker.close"
      @select="venuePicker.select"
      @preview="openVenueLocation"
      @manual-input="venuePicker.manualInput"
      @choose-location="venuePicker.chooseLocation"
    />

    <StickyActionBar>
      <AppButton block variant="lime" :disabled="!canSubmit" :loading="submitting" @click="handleSubmit">
        {{ submitting ? "保存中..." : editId ? "保存修改" : "创建比赛" }}
      </AppButton>
    </StickyActionBar>
  </view>
</template>

<style scoped>
@import "@/styles/page-surfaces.css";
.create-match-page {
  min-height: 100vh;
  /* 底部留白用操作栏 clearance token：含悬浮操作栏高度与全面屏安全区，硬编码 132rpx 会被按钮遮挡。 */
  padding: 0 28rpx var(--ui-action-bar-clearance);
  background: var(--ui-color-page);
  box-sizing: border-box;
}

.create-page-content {
  max-width: 900rpx;
  margin: 0 auto;
}

.create-hero {
  display: flex;
  align-items: center;
  gap: 22rpx;
  margin: 0 0 20rpx;
  padding: 28rpx 26rpx;
  border: var(--ui-border-default);
  border-radius: var(--ui-radius-card);
  background: var(--ui-color-surface);
  box-shadow: none;
}

.create-hero__copy {
  flex: 1;
  min-width: 0;
}

.create-hero-title {
  display: block;
  color: var(--ui-color-text);
  font-size: 30rpx;
  font-weight: 600;
  line-height: 1.18;
  word-break: break-word;
}

.create-hero__mark {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 72rpx;
  height: 72rpx;
  border: none;
  border-radius: var(--ui-radius-round);
  background: var(--ui-color-neutral-bg);
  color: var(--ui-color-text);
  font-size: 30rpx;
  font-weight: 600;
  overflow: hidden;
}

.create-hero__logo {
  width: 100%;
  height: 100%;
}


/* #ifdef MP-WEIXIN */
.create-match-page { padding-inline: var(--ui-page-padding-inline); }

.create-host-card {
  position: relative;
  overflow: hidden;
  border-radius: var(--ui-card-radius);
  background: var(--ui-card-bg);
  box-shadow: var(--ui-card-shadow);
}

.create-host-card__body {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 26rpx;
  box-sizing: border-box;
}

.create-host-card__crest {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 84rpx;
  height: 84rpx;
  border-radius: 22rpx;
  background: #e8f8ee;
  overflow: hidden;
}

.create-host-card__logo {
  width: 72rpx;
  height: 72rpx;
}

.create-host-card__initial {
  color: #137a3a;
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1;
}

.create-host-card__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.create-host-card__title-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  min-width: 0;
}

.create-host-card__team {
  color: var(--ui-color-text);
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.create-host-card__badge {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: #e8f8ee;
}

.create-host-card__badge-text {
  color: #137a3a;
  font-size: 20rpx;
  font-weight: 600;
  line-height: 1.2;
}

.create-host-card__summary {
  color: var(--ui-color-text-secondary);
  font-size: 23rpx;
  font-weight: 500;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.create-host-card__kit {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10rpx 14rpx;
  border-radius: 20rpx;
  background: #f5f7fb;
}
/* #endif */
</style>
