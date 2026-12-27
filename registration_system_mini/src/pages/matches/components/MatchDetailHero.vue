<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import KitPieceIcons from "./KitPieceIcons.vue";
import { useMinioImages } from "@/composables/useMinioImages";
import type { BackendActivity } from "@/types/backend";
import type { AppMatchPublicationMode } from "@/types/match";
import { getCustomNavMetrics } from "@/utils/customNav";
import {
  buildHeroKitDisplay,
  formatHeroDateLabel,
  resolveDisplayOpponentName,
  resolveOpponentCrestMode,
} from "../detailRedesignState";
import { HOME_REDESIGN_VISUAL_ASSETS } from "@/config/homeVisualAssets";

const { minioImageSrc } = useMinioImages();
const heroBgSrc = computed(() => minioImageSrc(HOME_REDESIGN_VISUAL_ASSETS.heroBg));
const mysteryShieldSrc = computed(() => minioImageSrc(HOME_REDESIGN_VISUAL_ASSETS.mysteryShield));
const navMetrics = getCustomNavMetrics();

const props = defineProps<{
  match: BackendActivity;
  publicationMode?: AppMatchPublicationMode | null;
  matchKindLabel: string;
  homeTeamLabel: string;
  displayOpponentLabel: string;
  homeTeamColor: string;
  awayTeamColor: string;
  homeShortsColor?: string | null;
  homeSocksColor?: string | null;
  awayShortsColor?: string | null;
  awaySocksColor?: string | null;
  homeTeamLogoUrl?: string;
  awayTeamLogoUrl?: string;
  matchClockLabel: string;
  matchLocation: string;
  feeLabel?: string;
  isPickupMatch?: boolean;
  isVenueMatch?: boolean;
  venueLeftLabel?: string;
  venueLeftCaption?: string;
  venueLeftEmpty?: boolean;
  venueRightLabel?: string;
  venueRightCaption?: string;
  venueRightEmpty?: boolean;
  recordedScore?: { host: number; away: number } | null;
}>();

const emit = defineEmits<{
  (event: "back"): void;
  (event: "openLocation"): void;
  (event: "openRoster"): void;
  (event: "openPoster"): void;
}>();

const homeLogoFailed = ref(false);
const awayLogoFailed = ref(false);
watch(() => props.homeTeamLogoUrl, () => { homeLogoFailed.value = false; });
watch(() => props.awayTeamLogoUrl, () => { awayLogoFailed.value = false; });

const navRowStyle = computed(() => ({
  paddingTop: `${navMetrics.headerTop}px`,
  paddingRight: `${navMetrics.capsuleReserveRight}px`,
  minHeight: `${navMetrics.headerMinHeight}px`,
}));

const navBarHeightStyle = computed(() => ({
  height: `${navMetrics.headerMinHeight}px`,
}));

const statusBadgeLabel = computed(() => {
  if (props.match.status === 2) return "已结束";
  if (props.match.status === 3) return "已取消";
  return props.matchKindLabel;
});

const dateLabel = computed(() => formatHeroDateLabel(props.match.holding_date));

const formatLabel = computed(() => {
  const players = props.match.players_per_team;
  return players && players > 0 ? `${players}人制` : "";
});

const metaLineText = computed(() => {
  const fee = (props.feeLabel || "费用待确认").split(" · ")[0] || "费用待确认";
  const base = formatLabel.value ? `${formatLabel.value} · ${fee}` : fee;
  return props.recordedScore ? `已完赛 · ${base}` : base;
});

const hasCoordinates = computed(
  () => props.match.location_latitude != null && props.match.location_longitude != null,
);

const leftTeamName = computed(() => {
  if (props.isVenueMatch && props.venueLeftLabel) return props.venueLeftLabel;
  return props.homeTeamLabel.trim() || "主队";
});

const rightTeamName = computed(() => {
  if (props.isVenueMatch && props.venueRightLabel) return props.venueRightLabel;
  return resolveDisplayOpponentName({
    rawOpponentName: props.displayOpponentLabel,
    publicationMode: props.publicationMode,
    isEmptyVenueSide: props.isVenueMatch && props.venueRightEmpty,
  });
});

const homeKitColors = computed(() => ({
  shirt: props.homeTeamColor,
  shorts: props.homeShortsColor ?? props.match.host_shorts_color,
  socks: props.homeSocksColor ?? props.match.host_socks_color,
}));

const awayKitColors = computed(() => ({
  shirt: props.awayTeamColor,
  shorts: props.awayShortsColor ?? props.match.away_shorts_color,
  socks: props.awaySocksColor ?? props.match.away_socks_color,
}));

const homeKit = computed(() => buildHeroKitDisplay(homeKitColors.value));
const awayKit = computed(() => buildHeroKitDisplay(awayKitColors.value));

const homeInitial = computed(() => Array.from(leftTeamName.value).slice(0, 2).join("") || "主");
const awayCrestMode = computed(() =>
  resolveOpponentCrestMode({
    awayLogoUrl: props.isVenueMatch ? "" : props.awayTeamLogoUrl,
    awayLogoFailed: awayLogoFailed.value,
    isEmptyVenueSide: Boolean(props.isVenueMatch && props.venueRightEmpty),
  }),
);
const leftEmptyVenue = computed(() => Boolean(props.isVenueMatch && props.venueLeftEmpty));

const leftSubText = computed(() => {
  if (props.isVenueMatch && props.venueLeftCaption) return props.venueLeftCaption;
  return homeKit.value.summary;
});

const rightSubText = computed(() => {
  if (props.isVenueMatch && props.venueRightCaption) return props.venueRightCaption;
  return awayKit.value.summary;
});

const showLeftKitIcons = computed(() => !props.isVenueMatch && homeKit.value.dots.length > 0);
const showRightKitIcons = computed(() => !props.isVenueMatch && awayCrestMode.value !== "empty" && awayKit.value.dots.length > 0);
const showPickupKitBadges = computed(() => Boolean(props.isPickupMatch && (homeKitColors.value.shirt || awayKitColors.value.shirt)));
</script>

<template>
  <view class="broadcast-hero">
    <image v-if="heroBgSrc" class="broadcast-hero__bg" :src="heroBgSrc" mode="aspectFill" aria-hidden="true" />
    <view class="broadcast-hero__tint" aria-hidden="true" />

    <!-- 自定义导航条（对齐微信右上角胶囊） -->
    <view class="hero-nav" :style="navRowStyle">
      <view
        class="hero-nav__back"
        :style="navBarHeightStyle"
        hover-class="hero-nav__back--pressed"
        @tap="emit('back')"
      >
        <AppIcon name="chevron-left" size="42rpx" tone="inverse" />
      </view>
      <view class="hero-nav__title-wrap" :style="navBarHeightStyle">
        <text class="hero-nav__title">{{ isPickupMatch ? "比赛详情" : match.name }}</text>
        <text class="hero-nav__tag">{{ statusBadgeLabel }}</text>
      </view>
    </view>

    <!-- 战报大记分牌 -->
    <view :class="['hero-board', isPickupMatch ? 'hero-board--single' : '']">
      <!-- 左侧主队 -->
      <view v-if="!isPickupMatch" class="hero-team">
        <view class="hero-team__crest-slot">
          <view v-if="leftEmptyVenue" class="team-crest team-crest--empty">
            <text class="team-crest__empty-mark">?</text>
          </view>
          <image
            v-else-if="homeTeamLogoUrl && !homeLogoFailed && !isVenueMatch"
            class="team-crest__img"
            :src="minioImageSrc(homeTeamLogoUrl)"
            mode="aspectFit"
            @error="minioImageSrc(homeTeamLogoUrl) && (homeLogoFailed = true)"
          />
          <view v-else class="team-crest team-crest--shield-home">
            <text class="team-crest__short">{{ homeInitial }}</text>
          </view>
        </view>

        <text class="hero-team__name">{{ leftTeamName }}</text>
        <view class="hero-team__kit">
          <view class="hero-team__kit-icons">
            <KitPieceIcons
              v-if="showLeftKitIcons"
              :shirt-color="homeKitColors.shirt"
              :shorts-color="homeKitColors.shorts"
              :socks-color="homeKitColors.socks"
              size="sm"
              on-dark
            />
          </view>
          <text class="hero-team__kit-text">{{ leftSubText || " " }}</text>
        </view>
      </view>

      <!-- 中央时间 / 比分 / 紧凑元信息与双胶囊操作 -->
      <view class="hero-center">
        <text v-if="isPickupMatch" class="hero-pickup-title">{{ match.name }}</text>
        <text class="hero-date">{{ dateLabel }}</text>
        <text v-if="recordedScore" class="hero-clock">{{ recordedScore.host }} : {{ recordedScore.away }}</text>
        <text v-else class="hero-clock">{{ matchClockLabel || "待定" }}</text>

        <view
          class="hero-meta-line"
          hover-class="hero-pill--pressed"
          @tap="emit('openRoster')"
        >
          <text class="hero-meta-line__text">{{ metaLineText }}</text>
        </view>

        <view v-if="showPickupKitBadges" class="hero-pickup-kits">
          <view class="hero-pickup-kit">
            <KitPieceIcons v-if="homeKitColors.shirt" :shirt-color="homeKitColors.shirt" size="sm" on-dark />
            <text class="hero-pickup-kit__text">{{ homeKitColors.shirt ? homeKit.summary : "待定" }}</text>
          </view>
          <text class="hero-pickup-kits__sep">/</text>
          <view class="hero-pickup-kit">
            <KitPieceIcons v-if="awayKitColors.shirt" :shirt-color="awayKitColors.shirt" size="sm" on-dark />
            <text class="hero-pickup-kit__text">{{ awayKitColors.shirt ? awayKit.summary : "待定" }}</text>
          </view>
        </view>

        <view
          class="hero-poster-btn"
          hover-class="hero-pill--pressed"
          @tap="emit('openPoster')"
        >
          <AppIcon name="image" size="24rpx" />
          <text class="hero-poster-btn__text">一键生成海报</text>
        </view>

        <view
          class="hero-pill-white"
          hover-class="hero-pill--pressed"
          @tap="emit('openLocation')"
        >
          <AppIcon name="map-pin" size="22rpx" />
          <text class="hero-pill-white__text">{{ matchLocation || "球场待定" }}</text>
          <AppIcon v-if="hasCoordinates" name="chevron-right" size="22rpx" tone="muted" />
        </view>
      </view>

      <!-- 右侧客队 / 神秘之师 -->
      <view v-if="!isPickupMatch" class="hero-team">
        <view class="hero-team__crest-slot">
          <image
            v-if="awayCrestMode === 'logo' && awayTeamLogoUrl"
            class="team-crest__img"
            :src="minioImageSrc(awayTeamLogoUrl)"
            mode="aspectFit"
            @error="minioImageSrc(awayTeamLogoUrl) && (awayLogoFailed = true)"
          />
          <view v-else-if="awayCrestMode === 'empty'" class="team-crest team-crest--empty">
            <text class="team-crest__empty-mark">?</text>
          </view>
          <image
            v-else-if="mysteryShieldSrc"
            class="team-crest__mystery"
            :src="mysteryShieldSrc"
            mode="aspectFit"
          />
        </view>

        <text class="hero-team__name">{{ rightTeamName }}</text>
        <view class="hero-team__kit">
          <view class="hero-team__kit-icons">
            <KitPieceIcons
              v-if="showRightKitIcons"
              :shirt-color="awayKitColors.shirt"
              :shorts-color="awayKitColors.shorts"
              :socks-color="awayKitColors.socks"
              size="sm"
              on-dark
            />
          </view>
          <text class="hero-team__kit-text">{{ rightSubText || " " }}</text>
        </view>
      </view>
    </view>

    <view class="broadcast-hero__edge" aria-hidden="true" />
  </view>
</template>

<style scoped>
/* 暗夜泛光球场战报 Hero：高保真还原批准原型 */
.broadcast-hero {
  position: relative;
  width: 100%;
  background: #062116;
  color: #ffffff;
  overflow: hidden;
  padding-bottom: 10rpx;
  box-sizing: border-box;
}

.broadcast-hero__bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.broadcast-hero__tint {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(4, 24, 16, 0.44) 0%,
    rgba(6, 30, 20, 0.22) 48%,
    rgba(4, 20, 14, 0.64) 100%
  );
  pointer-events: none;
}

.broadcast-hero__edge {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 4rpx;
  background: linear-gradient(
    90deg,
    rgba(30, 201, 92, 0.85) 0%,
    rgba(16, 185, 129, 0.82) 55%,
    rgba(249, 115, 22, 0.85) 100%
  );
  pointer-events: none;
}

.hero-nav {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  padding-left: 16rpx;
  padding-bottom: 6rpx;
  box-sizing: border-box;
}

.hero-nav__back {
  width: 68rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 999rpx;
  flex-shrink: 0;
}

.hero-nav__back--pressed {
  background: rgba(255, 255, 255, 0.14);
}

.hero-nav__title-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 10rpx;
  padding: 0 10rpx 0 4rpx;
}

.hero-nav__title {
  font-size: 32rpx;
  font-weight: 600;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 2rpx 10rpx rgba(0, 0, 0, 0.36);
}

.hero-nav__tag {
  flex-shrink: 0;
  font-size: 20rpx;
  font-weight: 600;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.2);
  color: rgba(255, 255, 255, 0.96);
  line-height: 1.3;
}

.hero-board {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 316rpx minmax(0, 1fr);
  align-items: center;
  padding: 6rpx 16rpx 14rpx;
  gap: 6rpx;
  box-sizing: border-box;
}

.hero-board--single {
  grid-template-columns: 1fr;
  justify-items: center;
  padding: 10rpx 36rpx 16rpx;
}

.hero-team {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  min-width: 0;
  gap: 6rpx;
}

.hero-team__crest-slot {
  width: 124rpx;
  height: 124rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.team-crest {
  width: 120rpx;
  height: 120rpx;
  border-radius: 30rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-sizing: border-box;
}

.team-crest__img {
  width: 118rpx;
  height: 118rpx;
  background: transparent;
  filter: drop-shadow(0 8rpx 18rpx rgba(0, 0, 0, 0.52));
  flex-shrink: 0;
}

.team-crest__mystery {
  width: 114rpx;
  height: 128rpx;
  filter: drop-shadow(0 8rpx 18rpx rgba(0, 0, 0, 0.52));
  flex-shrink: 0;
}

.team-crest--shield-home {
  background: linear-gradient(145deg, #16b954 0%, #0f766e 100%);
  border: 4rpx solid rgba(253, 224, 71, 0.9);
  box-shadow: 0 8rpx 20rpx rgba(0, 0, 0, 0.34);
}

.team-crest__short {
  color: #ffffff;
  font-size: 38rpx;
  font-weight: 700;
  letter-spacing: 2rpx;
}

.team-crest--empty {
  border: 3rpx dashed rgba(255, 255, 255, 0.38);
  background: rgba(255, 255, 255, 0.08);
}

.team-crest__empty-mark {
  color: rgba(255, 255, 255, 0.78);
  font-size: 40rpx;
  font-weight: 600;
}

.hero-team__name {
  width: 100%;
  height: 38rpx;
  font-size: 30rpx;
  font-weight: 600;
  letter-spacing: 0.4rpx;
  color: #ffffff;
  line-height: 38rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 2rpx;
}

.hero-team__kit {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 4rpx;
  width: 100%;
  max-width: 100%;
}

.hero-team__kit-icons {
  height: 32rpx;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.hero-team__kit-text {
  width: 100%;
  min-height: 24rpx;
  font-size: 20rpx;
  color: rgba(226, 232, 240, 0.80);
  line-height: 24rpx;
  text-align: center;
  overflow-wrap: anywhere;
}

.hero-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6rpx;
  min-width: 0;
}

.hero-pickup-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #ffffff;
  line-height: 1.24;
  margin-bottom: 2rpx;
  text-shadow: 0 2rpx 10rpx rgba(0, 0, 0, 0.32);
}

.hero-date {
  font-size: 24rpx;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.88);
  letter-spacing: 0.6rpx;
  line-height: 30rpx;
  white-space: nowrap;
}

.hero-clock {
  font-family: "DIN Alternate", "Helvetica Neue", "Arial Narrow", -apple-system, sans-serif;
  font-size: 72rpx;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -2rpx;
  color: #ffffff;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 6rpx 20rpx rgba(0, 0, 0, 0.32);
}

.hero-meta-line {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  padding: 2rpx 10rpx;
}

.hero-meta-line__text {
  color: rgba(226, 232, 240, 0.86);
  font-size: 22rpx;
  font-weight: 500;
  line-height: 28rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hero-pickup-kits {
  margin-top: 2rpx;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  padding: 6rpx 18rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.12);
}

.hero-pickup-kit {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
}

.hero-pickup-kit__text {
  color: rgba(255, 255, 255, 0.92);
  font-size: 22rpx;
  font-weight: 500;
  line-height: 28rpx;
}

.hero-pickup-kits__sep {
  color: rgba(226, 232, 240, 0.56);
  font-size: 20rpx;
}

.hero-poster-btn {
  margin-top: 6rpx;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  height: 50rpx;
  padding: 0 28rpx;
  border-radius: 999rpx;
  background: linear-gradient(135deg, #fef08a 0%, #f59e0b 100%);
  box-shadow: 0 6rpx 18rpx rgba(245, 158, 11, 0.36);
  box-sizing: border-box;
  max-width: 100%;
}

.hero-poster-btn__text {
  color: #1c1917;
  font-size: 23rpx;
  font-weight: 700;
  letter-spacing: 0.4rpx;
  white-space: nowrap;
}

.hero-pill-white {
  margin-top: 4rpx;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  height: 44rpx;
  max-width: 310rpx;
  padding: 0 18rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 6rpx 16rpx rgba(0, 0, 0, 0.22);
  box-sizing: border-box;
}

.hero-board--single .hero-pill-white {
  max-width: 580rpx;
}

.hero-pill-white__text {
  color: #1f2937;
  font-size: 22rpx;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hero-pill--pressed {
  opacity: 0.86;
}
</style>
