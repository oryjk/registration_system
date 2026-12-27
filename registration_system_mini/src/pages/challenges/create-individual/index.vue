<script setup lang="ts">
import {
  beijingDateKey,
  beijingTodayAt,
  formatTimeLabel,
  formatWeekdayLabel,
  mergeBeijingTime,
  parseDateValue,
} from "@/utils/datetime";
import { usePageRefresh } from "@/composables/usePageRefresh";
import { useAccentTheme } from "@/stores/theme";
import { computed, reactive, ref, watch } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import AppTabHeader from "@/components/AppTabHeader.vue";
import type { DailyWeatherDisplay } from "@/utils/weatherDisplay";
// #ifdef MP-WEIXIN
import AppIcon from "@/components/ui/AppIcon.vue";
import type { AppDailyWeatherItem } from "@/api/weather";
import { HOME_REDESIGN_VISUAL_ASSETS } from "@/config/homeVisualAssets";
import { useMinioImages } from "@/composables/useMinioImages";
import { findKitColorName, normalizeKitColorHex } from "@/utils/kitColors";
import {
  fetchCachedDailyWeather,
  indexDailyWeather,
  isValidWeatherCoordinates,
  weatherGridCacheKey,
} from "@/utils/weatherDisplay";
import VenuePickerSheet from "@/components/VenuePickerSheet.vue";
import { openVenueLocation } from "@/utils/venueLocation";
import PickupJerseyIcon from "./PickupJerseyIcon.vue";
import PickupKitColorSheet from "./PickupKitColorSheet.vue";
import PickupDetailDialogs, { type PickupDialogKind, type PickupPreviewRow } from "./PickupDetailDialogs.vue";
import {
  PICKUP_FORMAT_PRESETS,
  buildAutoPickupTitle,
  buildPickupDateCells,
  formatDualKitLabel,
  formatDurationBadge,
  shiftScheduleDate,
  shortenVenueName,
} from "./pickupCreateState";
// #endif
// #ifndef MP-WEIXIN
import MatchScheduleFields from "@/components/MatchScheduleFields.vue";
import AppButton from "@/components/ui/AppButton.vue";
import SegmentedControl from "@/components/ui/SegmentedControl.vue";
import type { SegmentOption } from "@/components/ui/SegmentedControl.vue";
import IndividualVenueField from "./IndividualVenueField.vue";
// #endif
import { createMatch, getMatchDetail, updateMyMatch } from "@/api/match";
import { useVenuePicker } from "@/composables/useVenuePicker";
import { preloadMiniReviewStatus, useMiniReviewStatus } from "@/stores/miniReview";
import { useTeamContext } from "@/stores/teamContext";
import { getCustomNavMetrics } from "@/utils/customNav";
import { mergeVenueHistory, readVenueHistory, rememberVenue } from "./venueHistory";
import type { VenueHistoryItem } from "./venueHistory";

// 散人约球（online_pickup）：所有参与者都是散人、无球队概念，任何登录用户可发布。
const { themePageStyle } = useAccentTheme();

const { currentUser, ensureSessionReady, refreshSessionContext } = useTeamContext();
const { shouldHideCreationEntrances } = useMiniReviewStatus();
const navMetrics = getCustomNavMetrics();
const submitting = ref(false);
const editId = ref("");
const editReady = ref(false);
// 场馆组局与散人约球共用这张表单：没有主队，只是分两边、不设总上限，且只能线下结算。
const isVenueMode = ref(false);
onLoad((query) => {
  editId.value = String(query?.editId || "");
  isVenueMode.value = query?.mode === "venue";
});

const reviewGateReady = ref(false);
const localVenues = ref<VenueHistoryItem[]>([]);

const form = reactive({
  title: "",
  paymentMode: "postpaid" as "prepaid" | "postpaid",
  location: "",
  locationLatitude: null as number | null,
  locationLongitude: null as number | null,
  playersPerTeam: "8",
  maxPlayers: "",
  feeType: "offline_aa" as import("@/types/match").AppMatchFeeType,
  feePerPerson: "",
  hostColor: "",
  awayColor: "",
  note: "",
});
const venuePicker = useVenuePicker(form);
const venueOptions = computed(() => mergeVenueHistory(localVenues.value, venuePicker.suggestions.value));

const holdingDate = ref(defaultTodayAt(20));
const matchEndTime = ref(defaultTodayAt(22));

async function loadEditForm() {
  if (!editId.value || editReady.value) return;
  const detail = await getMatchDetail(editId.value);
  const match = detail.match;
  if (match.publication_mode !== (isVenueMode.value ? "venue_hosted" : "online_pickup")) throw new Error("比赛类型不匹配");
  Object.assign(form, {
    title: match.name,
    location: match.location,
    locationLatitude: match.location_latitude ?? null,
    locationLongitude: match.location_longitude ?? null,
    playersPerTeam: String(match.players_per_team),
    maxPlayers: String(detail.groups.find((g) => g.kind === "individual_opponent")?.max_players ?? ""),
    feeType: match.fee_type || ((match.fee_per_person_cents ?? 0) > 0 ? "fixed_amount" : match.is_free ? "free" : "offline_aa"),
    paymentMode: match.payment_mode || "postpaid",
    feePerPerson: (match.fee_per_person_cents ?? 0) > 0 ? String((match.fee_per_person_cents ?? 0) / 100) : "",
    hostColor: match.host_color || "",
    awayColor: match.away_color || "",
    note: match.description || "",
  });
  holdingDate.value = parseDateValue(match.start_time).getTime();
  matchEndTime.value = parseDateValue(match.end_time).getTime();
  editReady.value = true;
}

// #ifdef MP-WEIXIN
const { minioImageSrc } = useMinioImages();
const heroBgSrc = computed(() => minioImageSrc(HOME_REDESIGN_VISUAL_ASSETS.heroBg));
const dailyWeatherItems = ref<AppDailyWeatherItem[]>([]);
let weatherLoadVersion = 0;
const kitSheetVisible = ref(false);
const activeDialog = ref<PickupDialogKind>(null);

const weatherCoords = computed(() =>
  isValidWeatherCoordinates(form.locationLatitude, form.locationLongitude)
    ? { latitude: form.locationLatitude as number, longitude: form.locationLongitude as number }
    : null,
);

const mpWeatherByDate = computed<Record<string, DailyWeatherDisplay>>(() =>
  indexDailyWeather(dailyWeatherItems.value),
);

async function loadScheduleWeather() {
  const version = ++weatherLoadVersion;
  try {
    const days = await fetchCachedDailyWeather({ coords: weatherCoords.value, days: 7 });
    if (version !== weatherLoadVersion) return;
    dailyWeatherItems.value = days;
  } catch {
    if (version !== weatherLoadVersion) return;
  }
}

watch(
  () => weatherGridCacheKey(weatherCoords.value),
  (nextKey, prevKey) => {
    if (!reviewGateReady.value || nextKey === prevKey) return;
    void loadScheduleWeather();
  },
);

const mpNavRowStyle = computed(() => ({
  paddingTop: `${navMetrics.headerTop}px`,
  paddingRight: `${navMetrics.capsuleReserveRight}px`,
  minHeight: `${navMetrics.headerMinHeight}px`,
}));

const mpCapsuleStyle = computed(() => ({
  height: `${navMetrics.headerMinHeight}px`,
}));

const mpNavTitleStyle = computed(() => ({
  height: `${navMetrics.headerMinHeight}px`,
}));

const playersPerTeamNum = computed(() => {
  const parsed = Number(form.playersPerTeam);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 8;
});

const autoTitle = computed(() =>
  buildAutoPickupTitle({
    holdingDate: holdingDate.value,
    location: form.location,
    playersPerTeam: playersPerTeamNum.value,
    isVenueMode: isVenueMode.value,
  }),
);

const displayTitle = computed(() => form.title.trim() || autoTitle.value);
const mpHeroSubtitle = computed(() =>
  isVenueMode.value
    ? "比赛分两边，每边可由一支球队占下，也可由散人凑满"
    : "通常由球场场馆发起，个人订好场地也可直接组局",
);

const quickVenueChips = computed(() =>
  venueOptions.value.slice(0, 3).map((item) => ({
    ...item,
    shortLabel: shortenVenueName(item.location),
  })),
);

const selectedDateKey = computed(() => beijingDateKey(holdingDate.value));
const todayDateKey = computed(() => beijingDateKey(Date.now()));
const dateCells = computed(() => buildPickupDateCells(holdingDate.value));
const startTimeLabel = computed(() => formatTimeLabel(holdingDate.value));
const endTimeLabel = computed(() => formatTimeLabel(matchEndTime.value));
const durationBadge = computed(() => formatDurationBadge(holdingDate.value, matchEndTime.value));

const isCustomFormat = computed(
  () => !PICKUP_FORMAT_PRESETS.includes(playersPerTeamNum.value as (typeof PICKUP_FORMAT_PRESETS)[number]),
);

const resolvedMaxPlayers = computed(() => {
  const parsed = Number(form.maxPlayers);
  if (Number.isInteger(parsed) && parsed >= defaultMinPlayers.value) return parsed;
  return defaultMaxPlayers.value;
});

const extraSubstituteCount = computed(() => Math.max(0, resolvedMaxPlayers.value - defaultMinPlayers.value));
const canDecreaseMax = computed(() => resolvedMaxPlayers.value > defaultMinPlayers.value);

const normalizedHostColor = computed(() => normalizeKitColorHex(form.hostColor));
const normalizedAwayColor = computed(() => normalizeKitColorHex(form.awayColor));
const hasAnyKitColor = computed(() => Boolean(normalizedHostColor.value || normalizedAwayColor.value));
const hostColorLabel = computed(() => findKitColorName(normalizedHostColor.value) || "待定");
const awayColorLabel = computed(() => findKitColorName(normalizedAwayColor.value) || "待定");

const mpFeeOptions = [
  { value: "offline_aa", label: "线下 AA" },
  { value: "free", label: "免费" },
  { value: "fixed_amount", label: "固定人均" },
] as const;

const previewRows = computed<PickupPreviewRow[]>(() => {
  const feeText = form.feeType === "fixed_amount"
    ? `¥${form.feePerPerson || "0"} / 人 · ${form.paymentMode === "prepaid" ? "赛前支付" : "赛后支付"}`
    : form.feeType === "free"
      ? "免费"
      : "线下 AA";
  const rows: PickupPreviewRow[] = [
    { label: "球场", value: form.location.trim() || "未选择" },
    { label: "日期", value: `${selectedDateKey.value} ${formatWeekdayLabel(holdingDate.value)}` },
    { label: "时间", value: `${startTimeLabel.value} – ${endTimeLabel.value}` },
    { label: "人制", value: `${playersPerTeamNum.value}人制` },
    {
      label: "报名",
      value: isVenueMode.value
        ? `每边 ${playersPerTeamNum.value} 人成行`
        : `${defaultMinPlayers.value} 人成行 · 上限 ${resolvedMaxPlayers.value} 人`,
    },
  ];
  const kitLabel = formatDualKitLabel(normalizedHostColor.value, normalizedAwayColor.value);
  if (kitLabel) {
    rows.push({ label: "球服", value: kitLabel });
  }
  rows.push({ label: "费用", value: feeText });
  if (form.note.trim()) {
    rows.push({ label: "说明", value: form.note.trim() });
  }
  return rows;
});

function handleMpBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
    return;
  }
  uni.switchTab({ url: "/pages/home/index" });
}

function handleMpHome() {
  uni.switchTab({ url: "/pages/home/index" });
}

function handleSelectDateCell(dateKey: string) {
  const shifted = shiftScheduleDate(holdingDate.value, matchEndTime.value, dateKey);
  holdingDate.value = shifted.holdingDate;
  matchEndTime.value = shifted.matchEndTime;
}

function handleMoreDateChange(event: Event) {
  const nextValue = (event as Event & { detail?: { value?: string } }).detail?.value;
  if (!nextValue) return;
  handleSelectDateCell(nextValue);
}

function handleSaveTimeDialog(payload: { startClock: string; endClock: string }) {
  holdingDate.value = mergeBeijingTime(holdingDate.value, payload.startClock);
  matchEndTime.value = mergeBeijingTime(holdingDate.value, payload.endClock);
}

function handleSelectFormatPreset(count: number) {
  if (isVenueMode.value && editId.value) return;
  const previousExtra = extraSubstituteCount.value;
  form.playersPerTeam = String(count);
  if (!isVenueMode.value) {
    form.maxPlayers = String(count * 2 + previousExtra);
  }
}

function handleSaveCustomFormat(count: number) {
  handleSelectFormatPreset(count);
}

function handleStepMaxPlayers(delta: number) {
  const next = Math.max(defaultMinPlayers.value, resolvedMaxPlayers.value + delta);
  form.maxPlayers = String(next);
}

function handleSaveLimitDialog(limit: number) {
  form.maxPlayers = String(limit);
}

function handleSaveTitleDialog(nextTitle: string) {
  form.title = nextTitle;
}

function handleSaveNoteDialog(nextNote: string) {
  form.note = nextNote;
}

function handleConfirmKitColors(payload: { colorA: string; colorB: string }) {
  form.hostColor = payload.colorA;
  form.awayColor = payload.colorB;
}

function handleOpenPreview() {
  if (!form.location.trim()) {
    handleOpenVenuePicker();
    uni.showToast({ title: "请先选择球场地点", icon: "none" });
    return;
  }
  activeDialog.value = "preview";
}
// #endif

// #ifndef MP-WEIXIN
const weatherByDate = computed<Record<string, DailyWeatherDisplay>>(() => ({}));
const pageStyle = computed(() => ({
  paddingTop: `${navMetrics.pageTopPadding + 8}px`,
}));
const heroCopy = computed(() => isVenueMode.value
  ? "比赛分两边，每边可由一支球队占下，也可由散人报名凑满。"
  : "所有参与者都是散人，发布后球员可直接报名。");
const paymentModeOptions: SegmentOption[] = [
  { label: "赛后支付", value: "postpaid" },
  { label: "赛前支付", value: "prepaid" },
];
const feeOptions = [
  { value: "offline_aa", label: "线下 AA", icon: "users" },
  { value: "free", label: "免费", icon: "circle-check" },
  { value: "fixed_amount", label: "具体金额", icon: "wallet" },
] as const;
const paymentModeCaption = computed(() => form.paymentMode === "prepaid"
  ? "球员报名时支付，按报名人数计算。" : "赛后按填写的人均金额结算。");
const playerCountValid = computed(() => Number.isInteger(Number(form.playersPerTeam)) && Number(form.playersPerTeam) > 0);
const timeValidMessage = computed(() => matchEndTime.value <= holdingDate.value ? "结束时间须晚于开始时间" : "");
const formIssue = computed(() => validateForm());
const canSubmit = computed(() => !formIssue.value && !submitting.value && (!editId.value || editReady.value));
const submitHint = computed(() => submitting.value ? "正在保存，请稍候…" : formIssue.value || (editId.value ? "保存后，比赛信息将同步更新。" : "发布后，球员可直接查看并报名。"));
// #endif

const pageTitle = computed(() => {
  const name = isVenueMode.value ? "场馆组局" : "散人约球";
  return editId.value ? `修改${name}` : name;
});

const defaultMinPlayers = computed(() => Number(form.playersPerTeam || 0) * 2);
const defaultMaxPlayers = computed(() => Number(form.playersPerTeam || 0) * 2 + 4);

function selectFeeType(value: typeof form.feeType) {
  form.feeType = value;
  if (value !== "fixed_amount") form.paymentMode = "postpaid";
}

function defaultTodayAt(hour: number) {
  return beijingTodayAt(hour);
}

// Go 后端 time.Time 只接受带时区的 RFC3339（如 ...T18:00:00.000Z），不能发本地无时区格式。
function toBackendDateTime(timestamp: number) {
  return new Date(timestamp).toISOString();
}

function handlePaymentModeChange(value: string) {
  form.paymentMode = value === "prepaid" ? "prepaid" : "postpaid";
}

function handleLocationInput() {
  form.locationLatitude = null;
  form.locationLongitude = null;
}

function handleVenueFocus() {
  localVenues.value = readVenueHistory(currentUser.value?.id ?? null);
  void venuePicker.loadSuggestions();
}

function handleOpenVenuePicker() {
  localVenues.value = readVenueHistory(currentUser.value?.id ?? null);
  venuePicker.open();
}

function resolveSubmitTitle() {
  const trimmed = form.title.trim();
  if (trimmed) return trimmed;
  // #ifdef MP-WEIXIN
  return autoTitle.value;
  // #endif
  // #ifndef MP-WEIXIN
  return "";
  // #endif
}

function validateForm() {
  if (!resolveSubmitTitle()) return "请填写约球标题";
  if (!form.location.trim()) return "请填写球场或在地图选点";

  const playersPerTeam = Number(form.playersPerTeam || 0);
  if (!Number.isInteger(playersPerTeam) || playersPerTeam <= 0) return "比赛人制请输入正整数";

  const maxPlayers = form.maxPlayers ? Number(form.maxPlayers) : null;
  if (maxPlayers !== null && (!Number.isInteger(maxPlayers) || maxPlayers <= 0)) return "最大人数请输入正整数";
  if (maxPlayers !== null && maxPlayers < defaultMinPlayers.value) return `最大人数不能少于成行的 ${defaultMinPlayers.value} 人`;

  if (form.feeType === "fixed_amount") {
    const value = Number(form.feePerPerson);
    if (!/^\d+(\.\d{1,2})?$/.test(form.feePerPerson) || !Number.isFinite(value) || value <= 0) return "请填写人均金额，至少 0.01 元，最多两位小数";
  }

  if (matchEndTime.value <= holdingDate.value) return "结束时间必须晚于开始时间";

  return "";
}

async function handleSubmit() {
  if (!editId.value && await guardReviewMode()) return;

  if (submitting.value || (editId.value && !editReady.value)) return;

  const message = validateForm();
  if (message) {
    uni.showToast({
      title: message,
      icon: "none",
    });
    return;
  }

  const feePerPerson = form.feeType === "fixed_amount" ? Number(form.feePerPerson) : null;
  const feePerPersonCents = feePerPerson !== null ? Math.round(feePerPerson * 100) : 0;
  const hostColor = form.hostColor.trim();
  const awayColor = form.awayColor.trim();
  submitting.value = true;
  try {
    const payload = {
      name: resolveSubmitTitle(),
      publication_mode: isVenueMode.value ? "venue_hosted" as const : "online_pickup" as const,
      players_per_team: Number(form.playersPerTeam),
      host_capacity_limit: !isVenueMode.value && form.maxPlayers ? Number(form.maxPlayers) : undefined,
      start_time: toBackendDateTime(holdingDate.value),
      end_time: toBackendDateTime(matchEndTime.value),
      location: form.location.trim(),
      location_latitude: form.locationLatitude ?? undefined,
      location_longitude: form.locationLongitude ?? undefined,
      description: form.note.trim(),
      is_free: form.feeType === "free",
      fee_type: form.feeType,
      payment_mode: form.paymentMode,
      fee_per_person_cents: feePerPersonCents,
      host_color: editId.value ? hostColor : hostColor || undefined,
      away_color: editId.value ? awayColor : awayColor || undefined,
    };
    const detail = editId.value
      ? await updateMyMatch(editId.value, isVenueMode.value ? payload : { ...payload, max_players: Number(form.maxPlayers || defaultMaxPlayers.value) })
      : await createMatch(payload);
    uni.$emit("home:data-may-changed");

    rememberVenue(currentUser.value?.id ?? null, {
      location: form.location.trim(),
      latitude: form.locationLatitude,
      longitude: form.locationLongitude,
    });

    uni.showToast({
      title: editId.value ? "修改已保存" : isVenueMode.value ? "场馆组局已发布" : "散人约球已发布",
      icon: "none",
    });
    const group = detail.groups.find((item) => item.kind === "individual_opponent") ?? detail.groups[0];
    uni.redirectTo({
      url: `/pages/matches/detail?id=${detail.match.id}${group ? `&groupId=${group.id}` : ""}`,
    });
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : "发布失败",
      icon: "none",
    });
  } finally {
    submitting.value = false;
  }
}

async function guardReviewMode() {
  await preloadMiniReviewStatus();
  if (!shouldHideCreationEntrances.value) return false;

  uni.showToast({
    title: "审核状态下暂不开放散人约球",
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
  localVenues.value = readVenueHistory(currentUser.value?.id ?? null);
  void venuePicker.loadSuggestions();
  try {
    await loadEditForm();
  } catch (error) {
    uni.showToast({ title: error instanceof Error ? error.message : "加载比赛失败，请返回重试", icon: "none" });
  }
});
usePageRefresh(() => refreshSessionContext());
</script>

<template>
  <page-meta :page-style="themePageStyle" />

  <!-- #ifdef MP-WEIXIN -->
  <view v-if="reviewGateReady" class="app-theme-scope mp-pickup-page" :style="themePageStyle">
    <!-- 通栏暗夜绿茵头图 + 透明磨砂返回胶囊 + 实时联动标题 -->
    <view class="mp-hero">
      <image v-if="heroBgSrc" class="mp-hero__bg" :src="heroBgSrc" mode="aspectFill" aria-hidden="true" />
      <view class="mp-hero__scrim" aria-hidden="true" />

      <view class="mp-nav" :style="mpNavRowStyle">
        <view class="mp-capsule" :style="mpCapsuleStyle">
          <view class="mp-capsule__side" hover-class="mp-pressed" @tap="handleMpBack">
            <AppIcon name="chevron-left" size="34rpx" tone="inverse" />
          </view>
          <view class="mp-capsule__div" aria-hidden="true" />
          <view class="mp-capsule__side" hover-class="mp-pressed" @tap="handleMpHome">
            <AppIcon name="house" size="30rpx" tone="inverse" />
          </view>
        </view>
        <view class="mp-nav__title-wrap" :style="mpNavTitleStyle">
          <text class="mp-nav__title">{{ editId ? pageTitle : isVenueMode ? "发起场馆组局" : "发起散人约球" }}</text>
        </view>
      </view>

      <view class="mp-hero__main">
        <view class="mp-hero__title-row" hover-class="mp-pressed" @tap="activeDialog = 'title'">
          <text class="mp-hero__title">{{ displayTitle }}</text>
          <AppIcon name="pencil" size="28rpx" tone="inverse" />
        </view>
        <text class="mp-hero__sub">{{ mpHeroSubtitle }}</text>
      </view>
    </view>

    <!-- 圆角纯白扁平表单流（零卡片套卡片，纯 1rpx 细线 + 14rpx 浅灰段隔） -->
    <view class="mp-sheet">
      <!-- 第一段：球场、日期、时间 -->
      <view class="mp-section">
        <view class="mp-field mp-field--venue">
          <view class="mp-row" hover-class="mp-pressed" @tap="handleOpenVenuePicker">
            <view class="mp-label">
              <AppIcon name="map-pin" size="34rpx" />
              <text class="mp-label__text">球场地点</text>
            </view>
            <view class="mp-val">
              <text class="mp-val__text" :class="{ 'mp-val__text--placeholder': !form.location }">
                {{ form.location || "请选择球场" }}
              </text>
              <AppIcon name="chevron-right" size="26rpx" tone="muted" />
            </view>
          </view>
          <view v-if="quickVenueChips.length" class="mp-pills mp-pills--venues">
            <view
              v-for="item in quickVenueChips"
              :key="item.location"
              class="mp-pill mp-pill--venue"
              :class="{ 'mp-pill--active': form.location === item.location }"
              hover-class="mp-pressed"
              @tap="venuePicker.select(item)"
            >
              <text class="mp-pill__text">{{ item.shortLabel }}</text>
            </view>
          </view>
        </view>

        <view class="mp-field">
          <view class="mp-row">
            <view class="mp-label">
              <AppIcon name="calendar-days" size="34rpx" />
              <text class="mp-label__text">比赛日期</text>
            </view>
            <picker mode="date" :value="selectedDateKey" :start="todayDateKey" @change="handleMoreDateChange">
              <view class="mp-more-link">
                <text class="mp-more-link__text">更多日期</text>
                <AppIcon name="chevron-right" size="24rpx" tone="muted" />
              </view>
            </picker>
          </view>

          <view class="mp-date-grid">
            <view
              v-for="cell in dateCells"
              :key="cell.key"
              class="mp-day"
              :class="{ 'mp-day--active': selectedDateKey === cell.key }"
              hover-class="mp-pressed"
              @tap="handleSelectDateCell(cell.key)"
            >
              <text class="mp-day__top">{{ cell.top }}</text>
              <text class="mp-day__num">{{ cell.day }}</text>
              <image
                v-if="mpWeatherByDate[cell.key]"
                class="mp-day__wicon"
                :src="selectedDateKey === cell.key ? mpWeatherByDate[cell.key].activeIconSrc : mpWeatherByDate[cell.key].iconSrc"
                mode="aspectFit"
                aria-hidden="true"
              />
              <text class="mp-day__temp">
                {{ mpWeatherByDate[cell.key] ? mpWeatherByDate[cell.key].tempText : (cell.inRecent ? "--" : "已选") }}
              </text>
            </view>
          </view>
        </view>

        <view class="mp-field">
          <view class="mp-row" hover-class="mp-pressed" @tap="activeDialog = 'time'">
            <view class="mp-label">
              <AppIcon name="clock" size="34rpx" />
              <text class="mp-label__text">比赛时间</text>
            </view>
            <view class="mp-time-val">
              <text v-if="durationBadge" class="mp-dur-badge">{{ durationBadge }}</text>
              <text class="mp-time-clock">{{ startTimeLabel }}</text>
              <text class="mp-time-arrow">→</text>
              <text class="mp-time-clock">{{ endTimeLabel }}</text>
              <AppIcon name="chevron-right" size="26rpx" tone="muted" />
            </view>
          </view>
        </view>
      </view>

      <!-- 第二段：人制、报名上限、球服颜色 -->
      <view class="mp-section">
        <view class="mp-field">
          <view class="mp-row">
            <view class="mp-label">
              <AppIcon name="football" size="34rpx" />
              <text class="mp-label__text">比赛人制</text>
            </view>
            <text class="mp-sub">每队 {{ playersPerTeamNum }} 人</text>
          </view>
          <view class="mp-pills mp-pills--formats">
            <view
              v-for="count in PICKUP_FORMAT_PRESETS"
              :key="count"
              class="mp-pill"
              :class="{ 'mp-pill--active': playersPerTeamNum === count, 'mp-pill--disabled': isVenueMode && !!editId }"
              hover-class="mp-pressed"
              @tap="handleSelectFormatPreset(count)"
            >
              <text class="mp-pill__text">{{ count }}人制</text>
            </view>
            <view
              class="mp-pill"
              :class="{ 'mp-pill--active': isCustomFormat, 'mp-pill--disabled': isVenueMode && !!editId }"
              hover-class="mp-pressed"
              @tap="!(isVenueMode && editId) && (activeDialog = 'format')"
            >
              <text class="mp-pill__text">{{ isCustomFormat ? `${playersPerTeamNum}人制` : "自定义" }}</text>
            </view>
          </view>
        </view>

        <view v-if="isVenueMode" class="mp-field mp-row">
          <view class="mp-label-stack">
            <view class="mp-label">
              <AppIcon name="users" size="34rpx" />
              <text class="mp-label__text">成行人数</text>
            </view>
            <text class="mp-sub mp-sub--indent">每边 {{ playersPerTeamNum }} 人成行，两边都成行才开踢</text>
          </view>
          <text class="mp-venue-side-val">{{ playersPerTeamNum }}人/边</text>
        </view>

        <view v-else class="mp-field mp-row">
          <view class="mp-label-stack">
            <view class="mp-label">
              <AppIcon name="users" size="34rpx" />
              <text class="mp-label__text">报名上限</text>
            </view>
            <text class="mp-sub mp-sub--indent">
              {{ defaultMinPlayers }} 人成行 · {{ extraSubstituteCount > 0 ? `含 ${extraSubstituteCount} 个替补位` : "无替补位" }}
            </text>
          </view>
          <view class="mp-counter">
            <view
              class="mp-counter__btn"
              :class="{ 'mp-counter__btn--disabled': !canDecreaseMax }"
              hover-class="mp-pressed"
              @tap="canDecreaseMax && handleStepMaxPlayers(-1)"
            >
              <text class="mp-counter__sym">−</text>
            </view>
            <view class="mp-counter__val" hover-class="mp-pressed" @tap="activeDialog = 'limit'">
              <text class="mp-counter__num">{{ resolvedMaxPlayers }}</text>
            </view>
            <view class="mp-counter__btn" hover-class="mp-pressed" @tap="handleStepMaxPlayers(1)">
              <text class="mp-counter__sym">+</text>
            </view>
          </view>
        </view>

        <view class="mp-field">
          <view class="mp-row" hover-class="mp-pressed" @tap="kitSheetVisible = true">
            <view class="mp-label">
              <PickupJerseyIcon outline-color="#334155" size="sm" />
              <text class="mp-label__text">球服颜色</text>
            </view>
            <view v-if="hasAnyKitColor" class="mp-kit-val">
              <view class="mp-kit-chip">
                <PickupJerseyIcon :color="normalizedHostColor" size="sm" />
                <text class="mp-kit-chip__text">{{ hostColorLabel }}</text>
              </view>
              <text class="mp-kit-vs">/</text>
              <view class="mp-kit-chip">
                <PickupJerseyIcon :color="normalizedAwayColor" size="sm" />
                <text class="mp-kit-chip__text">{{ awayColorLabel }}</text>
              </view>
              <AppIcon name="chevron-right" size="26rpx" tone="muted" />
            </view>
            <view v-else class="mp-val">
              <text class="mp-val__muted">建议选两种颜色</text>
              <AppIcon name="chevron-right" size="26rpx" tone="muted" />
            </view>
          </view>
        </view>
      </view>

      <!-- 第三段：费用与补充说明 -->
      <view class="mp-section">
        <view class="mp-field mp-row">
          <view class="mp-label">
            <AppIcon name="wallet" size="34rpx" />
            <text class="mp-label__text">预计费用</text>
          </view>
          <view class="mp-pills mp-pills--inline">
            <view
              v-for="opt in mpFeeOptions"
              :key="opt.value"
              class="mp-pill mp-pill--compact"
              :class="{ 'mp-pill--active': form.feeType === opt.value }"
              hover-class="mp-pressed"
              @tap="selectFeeType(opt.value)"
            >
              <text class="mp-pill__text">{{ opt.label }}</text>
            </view>
          </view>
        </view>

        <template v-if="form.feeType === 'fixed_amount'">
          <view class="mp-field mp-row">
            <text class="mp-label__text mp-label__text--plain">人均金额</text>
            <view class="mp-price-wrap">
              <input
                v-model="form.feePerPerson"
                class="mp-price-input"
                type="digit"
                maxlength="9"
                placeholder="0.00"
                placeholder-class="mp-price-ph"
              />
              <text class="mp-price-unit">元 / 人</text>
            </view>
          </view>

          <view v-if="!isVenueMode" class="mp-field mp-row">
            <text class="mp-label__text mp-label__text--plain">支付方式</text>
            <view class="mp-pills mp-pills--inline">
              <view
                class="mp-pill mp-pill--compact"
                :class="{ 'mp-pill--active': form.paymentMode === 'postpaid' }"
                hover-class="mp-pressed"
                @tap="handlePaymentModeChange('postpaid')"
              >
                <text class="mp-pill__text">赛后支付</text>
              </view>
              <view
                class="mp-pill mp-pill--compact"
                :class="{ 'mp-pill--active': form.paymentMode === 'prepaid' }"
                hover-class="mp-pressed"
                @tap="handlePaymentModeChange('prepaid')"
              >
                <text class="mp-pill__text">赛前支付</text>
              </view>
            </view>
          </view>
        </template>

        <view class="mp-field mp-field--last">
          <view class="mp-row" hover-class="mp-pressed" @tap="activeDialog = 'note'">
            <view class="mp-label">
              <AppIcon name="message-circle" size="34rpx" />
              <text class="mp-label__text">补充说明</text>
            </view>
            <view class="mp-val mp-val--note">
              <text class="mp-val__note-text">{{ form.note.trim() || "选填" }}</text>
              <AppIcon name="chevron-right" size="26rpx" tone="muted" />
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 底部吸底操作栏：预览 + 发布 -->
    <view class="mp-footer">
      <view class="mp-preview-btn" hover-class="mp-pressed" @tap="handleOpenPreview">
        <AppIcon name="eye" size="38rpx" />
        <text class="mp-preview-btn__text">预览</text>
      </view>
      <view
        class="mp-submit-btn"
        :class="{ 'mp-submit-btn--disabled': submitting || (!!editId && !editReady) }"
        hover-class="mp-pressed"
        @tap="handleSubmit"
      >
        <text class="mp-submit-btn__text">
          {{ submitting ? "保存中..." : editId ? "保存修改" : isVenueMode ? "发布场馆组局" : "发布散人约球" }}
        </text>
      </view>
    </view>

    <VenuePickerSheet
      :visible="venuePicker.visible.value"
      :suggestions="venueOptions"
      :loading="venuePicker.loading.value"
      :current-location="form.location"
      @close="venuePicker.close"
      @select="venuePicker.select"
      @preview="openVenueLocation"
      @manual-input="venuePicker.manualInput"
      @choose-location="venuePicker.chooseLocation"
    />

    <PickupKitColorSheet
      :visible="kitSheetVisible"
      :color-a="form.hostColor"
      :color-b="form.awayColor"
      :theme-style="themePageStyle"
      @close="kitSheetVisible = false"
      @confirm="handleConfirmKitColors"
    />

    <PickupDetailDialogs
      :kind="activeDialog"
      :theme-style="themePageStyle"
      :title-value="form.title"
      :auto-title="autoTitle"
      :holding-date="holdingDate"
      :match-end-time="matchEndTime"
      :players-per-team="playersPerTeamNum"
      :max-players="resolvedMaxPlayers"
      :min-players="defaultMinPlayers"
      :note-value="form.note"
      :preview-title="displayTitle"
      :preview-rows="previewRows"
      preview-action-label="继续编辑"
      @close="activeDialog = null"
      @save-title="handleSaveTitleDialog"
      @save-time="handleSaveTimeDialog"
      @save-format="handleSaveCustomFormat"
      @save-limit="handleSaveLimitDialog"
      @save-note="handleSaveNoteDialog"
      @confirm-preview="activeDialog = null"
    />
  </view>
  <!-- #endif -->

  <!-- #ifndef MP-WEIXIN -->
  <view v-if="reviewGateReady" class="app-theme-scope ui-card-page individual-create-page" :style="[themePageStyle, pageStyle]">
    <AppTabHeader :title="pageTitle" showBack />

    <view class="create-page-content">
      <view class="create-intro">
        <view class="create-intro__label">
          <image class="create-intro__icon" src="/static/icons/lucide/trophy.png" mode="aspectFit" aria-hidden="true" />
          <text class="create-intro__tag">公开约球</text>
        </view>
        <text class="create-intro__copy">{{ heroCopy }}</text>
      </view>

      <view class="form-section ui-card-panel">
        <view class="form-section__head">
          <view class="form-section__mark">
            <image class="form-section__icon" src="/static/icons/lucide/users.png" mode="aspectFit" aria-hidden="true" />
          </view>
          <view class="form-section__copy">
            <text class="form-section__title">约球信息</text>
            <text class="form-section__caption">起个好找的标题，确定人数</text>
          </view>
        </view>
        <view class="form-field">
          <text class="form-label">约球标题 <text class="form-required">必填</text></text>
          <input v-model="form.title" class="form-input" maxlength="60" placeholder="例如：周三晚 8 人制散人局" placeholder-class="form-placeholder" />
        </view>
        <view class="form-grid">
          <view class="form-field">
            <text class="form-label">比赛人制</text>
            <view class="form-number">
              <input v-model="form.playersPerTeam" :disabled="isVenueMode && !!editId" class="form-number__input" type="number" placeholder="8" placeholder-class="form-placeholder" />
              <text class="form-number__unit">人 / 队</text>
            </view>
          </view>
          <view v-if="!isVenueMode" class="form-field">
            <text class="form-label">报名上限 <text class="form-optional">可选</text></text>
            <view class="form-number">
              <input v-model="form.maxPlayers" class="form-number__input" type="number" :placeholder="`${defaultMaxPlayers}`" placeholder-class="form-placeholder" />
              <text class="form-number__unit">人</text>
            </view>
          </view>
        </view>
        <text v-if="playerCountValid && isVenueMode" class="form-summary">
          每边 {{ form.playersPerTeam }} 人成行，两边都成行才开踢
        </text>
        <text v-else-if="playerCountValid" class="form-summary">
          {{ defaultMinPlayers }} 人可开踢 · 最多 {{ form.maxPlayers || defaultMaxPlayers }} 人报名
        </text>
      </view>

      <view class="form-section ui-card-panel">
        <view class="form-section__head">
          <view class="form-section__mark">
            <image class="form-section__icon" src="/static/icons/lucide/clock.png" mode="aspectFit" aria-hidden="true" />
          </view>
          <view class="form-section__copy">
            <text class="form-section__title">比赛时间</text>
            <text class="form-section__caption">先选日期，再定开踢和结束时间</text>
          </view>
        </view>
        <MatchScheduleFields
          compact
          :holding-date="holdingDate"
          :match-end-time="matchEndTime"
          :time-valid-message="timeValidMessage"
          :weather-by-date="weatherByDate"
          @update:holding-date="holdingDate = $event"
          @update:match-end-time="matchEndTime = $event"
        />
      </view>

      <view class="form-section ui-card-panel">
        <view class="form-section__head">
          <view class="form-section__mark">
            <image class="form-section__icon" src="/static/icons/lucide/map-pin.png" mode="aspectFit" aria-hidden="true" />
          </view>
          <view class="form-section__copy">
            <text class="form-section__title">场地与报名</text>
            <text class="form-section__caption">选择场地与费用方式</text>
          </view>
        </view>
        <view class="form-field">
          <text class="form-label">球场或地点 <text class="form-required">必填</text></text>
          <IndividualVenueField
            v-model="form.location"
            :venues="venueOptions"
            :selected-from-map="form.locationLatitude != null && form.locationLongitude != null"
            @focus="handleVenueFocus"
            @manual-input="handleLocationInput"
            @select="venuePicker.select"
            @choose-location="venuePicker.chooseLocation"
          />
        </view>
        <view class="form-field">
          <text class="form-label">预计费用</text>
          <view class="fee-options">
            <button v-for="option in feeOptions" :key="option.value" class="fee-option" :class="{ 'fee-option--selected': form.feeType === option.value }" @tap="selectFeeType(option.value)">
              <image class="fee-option__icon" :src="`/static/icons/lucide/${option.icon}.png`" mode="aspectFit" />
              <text>{{ option.label }}</text>
            </button>
          </view>
          <text v-if="form.feeType !== 'fixed_amount'" class="form-caption">{{ form.feeType === 'offline_aa' ? '费用由参与者线下分摊，具体金额由组织者结算。' : '球员免费参加，无需支付报名费。' }}</text>
        </view>
        <template v-if="form.feeType === 'fixed_amount'">
          <view class="form-field">
            <text class="form-label">人均金额 <text class="form-required">必填</text></text>
            <view class="form-number">
              <input v-model="form.feePerPerson" class="form-number__input" type="digit" placeholder="请输入金额" placeholder-class="form-placeholder" />
              <text class="form-number__unit">元 / 人</text>
            </view>
          </view>
          <view v-if="!isVenueMode" class="form-field">
            <text class="form-label">支付方式</text>
            <SegmentedControl :model-value="form.paymentMode" :options="paymentModeOptions" @change="handlePaymentModeChange" />
            <text class="form-caption">{{ paymentModeCaption }}</text>
          </view>
        </template>
        <view class="form-field">
          <text class="form-label">补充说明 <text class="form-optional">可选</text></text>
          <textarea
            v-model="form.note"
            class="form-textarea"
            maxlength="200"
            placeholder="例如：集合时间、停车信息或踢球要求"
            placeholder-class="form-placeholder"
            :adjust-position="true"
            :cursor-spacing="120"
            :show-confirm-bar="false"
          />
        </view>
      </view>

      <view class="create-submit">
        <text class="create-submit__hint">{{ submitHint }}</text>
        <view class="create-submit__button">
          <AppButton block :variant="canSubmit || submitting ? 'lime' : 'muted'" :disabled="!canSubmit" :loading="submitting" @click="handleSubmit">
            {{ submitting ? "保存中..." : editId ? "保存修改" : isVenueMode ? "发布场馆组局" : "发布散人约球" }}
          </AppButton>
        </view>
      </view>
    </view>
  </view>
  <!-- #endif -->
</template>

<style scoped>
/* #ifdef MP-WEIXIN */
.mp-pickup-page {
  min-height: 100vh;
  padding-bottom: calc(146rpx + env(safe-area-inset-bottom));
  background: #ffffff;
  color: #142035;
  box-sizing: border-box;
}

.mp-pressed {
  opacity: 0.72;
}

/* ==================== 暗夜绿茵通栏头图 ==================== */
.mp-hero {
  position: relative;
  min-height: 364rpx;
  padding: 0 24rpx 64rpx;
  background: #062116;
  color: #ffffff;
  overflow: hidden;
  box-sizing: border-box;
}

.mp-hero__bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
}

.mp-hero__scrim {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(180deg, rgba(0, 23, 17, 0.44) 0%, rgba(0, 21, 12, 0.22) 38%, rgba(0, 30, 21, 0.68) 76%, rgba(2, 40, 27, 0.44) 100%);
  pointer-events: none;
}

.mp-nav {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  box-sizing: border-box;
}

.mp-capsule {
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  width: 138rpx;
  border-radius: 999rpx;
  border: 2rpx solid rgba(255, 255, 255, 0.36);
  background: rgba(4, 21, 19, 0.34);
  backdrop-filter: blur(12rpx);
  box-sizing: border-box;
  flex-shrink: 0;
}

.mp-capsule__side {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  height: 100%;
}

.mp-capsule__div {
  width: 2rpx;
  height: 26rpx;
  background: rgba(255, 255, 255, 0.32);
}

.mp-nav__title-wrap {
  position: absolute;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.mp-nav__title {
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}

.mp-hero__main {
  position: relative;
  z-index: 2;
  padding: 40rpx 12rpx 0;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.mp-hero__title-row {
  display: inline-flex;
  align-items: center;
  gap: 14rpx;
  max-width: 100%;
}

.mp-hero__title {
  color: #ffffff;
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1.32;
  text-shadow: 0 2rpx 14rpx rgba(0, 32, 22, 0.85);
  overflow-wrap: anywhere;
}

.mp-hero__sub {
  color: #dcf6e8;
  font-size: 24rpx;
  line-height: 1.45;
}

/* ==================== 圆角纯白扁平流 ==================== */
.mp-sheet {
  position: relative;
  z-index: 3;
  margin-top: -36rpx;
  border-radius: 40rpx 40rpx 0 0;
  background: #ffffff;
  overflow: hidden;
}

.mp-section {
  padding: 0 34rpx;
  background: #ffffff;
}

.mp-section + .mp-section {
  border-top: 14rpx solid #f5f7fa;
}

.mp-field {
  padding: 26rpx 0;
  box-sizing: border-box;
}

.mp-field + .mp-field {
  border-top: 2rpx solid #edf0f4;
}

.mp-field--venue {
  padding-top: 32rpx;
}

.mp-field--last {
  padding-bottom: 36rpx;
}

.mp-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.mp-label {
  display: inline-flex;
  align-items: center;
  gap: 14rpx;
  flex-shrink: 0;
}

.mp-label-stack {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  min-width: 0;
}

.mp-label__text {
  color: #142035;
  font-size: 28rpx;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
}

.mp-label__text--plain {
  font-weight: 600;
}

.mp-sub {
  color: #69768a;
  font-size: 24rpx;
  line-height: 1.35;
}

.mp-sub--indent {
  padding-left: 48rpx;
}

.mp-val {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10rpx;
  flex: 1;
  min-width: 0;
}

.mp-val__text {
  color: #142035;
  font-size: 28rpx;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mp-val__text--placeholder {
  color: #087736;
}

.mp-val__muted {
  color: #69768a;
  font-size: 26rpx;
  font-weight: 400;
}

.mp-val--note {
  max-width: 64%;
}

.mp-val__note-text {
  color: #69768a;
  font-size: 26rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 通用轻胶囊 */
.mp-pills {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.mp-pills--venues,
.mp-pills--formats {
  margin-top: 20rpx;
}

.mp-pills--inline {
  flex-shrink: 0;
}

.mp-pill {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 66rpx;
  padding: 8rpx 12rpx;
  border-radius: 18rpx;
  background: #f4f5f8;
  color: #4b5667;
  box-sizing: border-box;
}

.mp-pill--venue {
  min-height: 56rpx;
  padding: 6rpx 14rpx;
}

.mp-pill--compact {
  flex: none;
  min-height: 62rpx;
  padding: 6rpx 20rpx;
}

.mp-pill--active {
  background: #e8f8ee;
  color: #087736;
  box-shadow: inset 0 0 0 2rpx rgba(20, 185, 87, 0.22);
}

.mp-pill--disabled {
  opacity: 0.5;
}

.mp-pill__text {
  color: inherit;
  font-size: 25rpx;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mp-pill--active .mp-pill__text {
  font-weight: 600;
}

/* 6 日天气齐平网格 */
.mp-more-link {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;
}

.mp-more-link__text {
  color: #69768a;
  font-size: 24rpx;
}

.mp-date-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8rpx;
  margin-top: 20rpx;
}

.mp-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2rpx;
  height: 148rpx;
  border-radius: 24rpx;
  color: #142035;
}

.mp-day--active {
  background: #16b954;
  color: #ffffff;
  box-shadow: 0 6rpx 16rpx rgba(22, 185, 84, 0.24);
}

.mp-day__top {
  font-size: 23rpx;
  font-weight: 500;
  line-height: 1.15;
}

.mp-day__num {
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.mp-day__wicon {
  width: 32rpx;
  height: 32rpx;
  margin: 6rpx 0 2rpx;
}

.mp-day__temp {
  color: #69768a;
  font-size: 20rpx;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.mp-day--active .mp-day__temp {
  color: rgba(255, 255, 255, 0.94);
}

/* 比赛时间单行 */
.mp-time-val {
  display: inline-flex;
  align-items: center;
  gap: 12rpx;
}

.mp-dur-badge {
  padding: 6rpx 12rpx;
  border-radius: 12rpx;
  background: #e8f8ee;
  color: #087736;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.1;
}

.mp-time-clock {
  color: #142035;
  font-size: 32rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.mp-time-arrow {
  color: #9ba9b9;
  font-size: 26rpx;
}

/* 报名上限步进器 */
.mp-venue-side-val {
  color: #087736;
  font-size: 28rpx;
  font-weight: 600;
}

.mp-counter {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;
  flex-shrink: 0;
}

.mp-counter__btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64rpx;
  height: 64rpx;
  border-radius: 999rpx;
  border: 2rpx solid #dce2e8;
  box-sizing: border-box;
}

.mp-counter__btn--disabled {
  opacity: 0.38;
}

.mp-counter__sym {
  color: #142035;
  font-size: 38rpx;
  line-height: 1;
}

.mp-counter__val {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 92rpx;
  height: 64rpx;
}

.mp-counter__num {
  color: #142035;
  font-size: 36rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

/* 球服颜色行 */
.mp-kit-val {
  display: inline-flex;
  align-items: center;
  gap: 12rpx;
}

.mp-kit-chip {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
}

.mp-kit-chip__text {
  color: #142035;
  font-size: 26rpx;
  font-weight: 600;
}

.mp-kit-vs {
  color: #9ba9b9;
  font-size: 22rpx;
}

/* 人均金额行 */
.mp-price-wrap {
  display: inline-flex;
  align-items: center;
  gap: 10rpx;
}

.mp-price-input {
  width: 160rpx;
  height: 60rpx;
  color: #142035;
  font-size: 34rpx;
  font-weight: 700;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.mp-price-ph {
  color: #9ba5b8;
  font-weight: 500;
}

.mp-price-unit {
  color: #69768a;
  font-size: 26rpx;
}

/* ==================== 吸底操作栏 ==================== */
.mp-footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 28rpx;
  padding: 20rpx 34rpx calc(24rpx + env(safe-area-inset-bottom));
  border-top: 2rpx solid #ebeff3;
  background: #ffffff;
  box-shadow: 0 -8rpx 30rpx rgba(32, 60, 89, 0.04);
  box-sizing: border-box;
}

.mp-preview-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  min-width: 80rpx;
}

.mp-preview-btn__text {
  color: #364658;
  font-size: 22rpx;
  font-weight: 500;
  line-height: 1.1;
}

.mp-submit-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 90rpx;
  border-radius: 999rpx;
  background: #16b954;
}

.mp-submit-btn--disabled {
  opacity: 0.48;
}

.mp-submit-btn__text {
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 600;
  letter-spacing: 0.8rpx;
}
/* #endif */

/* #ifndef MP-WEIXIN */
@import "@/styles/page-surfaces.css";
@import "@/styles/list-surfaces.css";
.individual-create-page {
  min-height: 100vh;
  padding: 0 28rpx calc(44rpx + env(safe-area-inset-bottom));
  background: var(--ui-color-page);
  box-sizing: border-box;
}

.create-page-content {
  width: 100%;
  max-width: 900rpx;
  margin: 0 auto;
  box-sizing: border-box;
}

.create-intro {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  margin-bottom: 20rpx;
  padding: 20rpx 24rpx;
  border-radius: var(--ui-radius-button);
  background: var(--ui-color-accent-soft);
}

.create-intro__label {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.create-intro__icon {
  width: 26rpx;
  height: 26rpx;
  flex-shrink: 0;
  filter: var(--ui-primitive-icon-filter, none);
}

.create-intro__tag {
  color: var(--ui-color-accent-deep);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.3;
}

.create-intro__copy {
  color: var(--ui-color-text);
  font-size: 24rpx;
  line-height: 1.5;
}

.form-section {
  margin-top: 18rpx;
  padding: 26rpx 24rpx 28rpx;
  border: var(--ui-border-default);
  border-radius: var(--ui-radius-card);
  background: var(--ui-color-surface);
  box-sizing: border-box;
}

.form-section__head {
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
}

.form-section__mark {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 48rpx;
  height: 48rpx;
  border-radius: var(--ui-radius-round);
  background: var(--ui-color-accent-soft);
}

.form-section__icon {
  width: 28rpx;
  height: 28rpx;
  filter: var(--ui-primitive-icon-filter, none);
}

.form-section__copy {
  min-width: 0;
}

.form-section__title,
.form-section__caption {
  display: block;
}

.form-section__title {
  color: var(--ui-color-text);
  font-size: 30rpx;
  font-weight: 600;
  line-height: 1.3;
}

.form-section__caption {
  margin-top: 2rpx;
  color: var(--ui-color-text-muted);
  font-size: 22rpx;
  line-height: 1.45;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16rpx;
}

.form-field {
  margin-top: 24rpx;
}

.form-label {
  display: block;
  margin-bottom: 12rpx;
  color: var(--ui-color-text);
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.35;
}

.form-required,
.form-optional {
  margin-left: 8rpx;
  font-size: 20rpx;
  font-weight: 400;
}

.form-required { color: var(--ui-color-accent-deep); }
.form-optional { color: var(--ui-color-text-muted); }

.form-summary {
  display: block;
  margin-top: 20rpx;
  padding: 14rpx 18rpx;
  border-radius: var(--ui-radius-button);
  background: var(--ui-color-accent-soft);
  color: var(--ui-color-text);
  font-size: 22rpx;
  line-height: 1.45;
}

.form-caption {
  display: block;
  margin-top: 12rpx;
  color: var(--ui-color-text-muted);
  font-size: 22rpx;
  line-height: 1.5;
}

.form-input,
.form-textarea,
.form-number {
  width: 100%;
  border: var(--ui-border-default);
  border-radius: var(--ui-radius-button);
  background: var(--ui-color-surface);
  color: var(--ui-color-text);
  font-size: 28rpx;
  box-sizing: border-box;
}

.form-input {
  height: 80rpx;
  padding: 0 20rpx;
}

.form-number {
  display: flex;
  align-items: center;
  min-width: 0;
  height: 80rpx;
  padding: 0 16rpx 0 20rpx;
}

.form-number__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  color: var(--ui-color-text);
  font-size: 28rpx;
}

.form-number__unit {
  flex-shrink: 0;
  margin-left: 6rpx;
  color: var(--ui-color-text-muted);
  font-size: 20rpx;
  white-space: nowrap;
}

.form-placeholder {
  color: var(--ui-color-text-disabled);
  font-size: 24rpx;
}

.form-textarea {
  min-height: 138rpx;
  padding: 20rpx;
  line-height: 1.5;
}

.create-submit {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 14rpx;
  margin-top: 28rpx;
  padding: 0 2rpx;
}

.create-submit__hint {
  color: var(--ui-color-text-muted);
  font-size: 22rpx;
  line-height: 1.45;
  text-align: center;
}

.create-submit__button {
  display: flex;
  flex-direction: column;
  align-items: stretch;
}
.fee-options { display: flex; gap: 12rpx; }
.fee-option { flex: 1; min-width: 0; margin: 0; padding: 24rpx 8rpx; display: flex; flex-direction: column; align-items: center; gap: 12rpx; font-size: 26rpx; line-height: 1.4; border: var(--ui-border-default); border-radius: var(--ui-radius-button); color: var(--ui-color-text); background: var(--ui-color-surface); }
.fee-option::after { border: 0; }
.fee-option--selected { border-color: var(--ui-color-accent); background: var(--ui-color-accent-soft); font-weight: 600; }
.fee-option__icon { width: 36rpx; height: 36rpx; }
/* #endif */
</style>
