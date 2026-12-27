<script setup lang="ts">
import { computed } from "vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import KitPieceIcons from "./KitPieceIcons.vue";
import type { BackendActivity } from "@/types/backend";
import {
  buildHeroKitDisplay,
  formatHeroDateLabel,
  formatHeroTimeRange,
  splitMatchDescription,
} from "../detailRedesignState";

const props = defineProps<{
  match: BackendActivity;
  matchKindLabel: string;
  matchClockLabel: string;
  matchLocation: string;
  feeLabel: string;
  countdownText: string;
  isPickupMatch: boolean;
  homeTeamLabel: string;
  displayOpponentLabel: string;
  homeTeamColor: string;
  awayTeamColor: string;
  homeShortsColor?: string | null;
  homeSocksColor?: string | null;
  awayShortsColor?: string | null;
  awaySocksColor?: string | null;
}>();

const emit = defineEmits<{
  (event: "openLocation"): void;
}>();

const fullTimeLabel = computed(() => {
  const datePart = formatHeroDateLabel(props.match.holding_date);
  const rangePart = formatHeroTimeRange(props.match.holding_date, props.match.end_time, props.matchClockLabel);
  return rangePart ? `${datePart} ${rangePart}` : datePart;
});

const formatSpecLabel = computed(() => {
  const players = props.match.players_per_team;
  const size = players && players > 0 ? `${players}人制` : "";
  return size ? `${size} · ${props.matchKindLabel}` : props.matchKindLabel;
});

const hasCoordinates = computed(
  () => props.match.location_latitude != null && props.match.location_longitude != null,
);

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
const hasPickupKitColors = computed(
  () => props.isPickupMatch && Boolean(homeKit.value.dots.length || awayKit.value.dots.length),
);

const descriptionLines = computed(() => splitMatchDescription(props.match.description));
</script>

<template>
  <view class="info-tab">
    <view class="info-card">
      <view class="info-card__head">
        <text class="info-card__title">比赛信息</text>
      </view>

      <view class="info-kv">
        <text class="info-kv__label">比赛时间</text>
        <text class="info-kv__val">{{ fullTimeLabel }}</text>
      </view>

      <view
        class="info-kv info-kv--tap"
        hover-class="info-kv--pressed"
        @tap="emit('openLocation')"
      >
        <text class="info-kv__label">球场地址</text>
        <view class="info-kv__link">
          <AppIcon name="map-pin" size="24rpx" />
          <text class="info-kv__val info-kv__val--link">{{ matchLocation || "待定" }}</text>
          <AppIcon v-if="hasCoordinates" name="chevron-right" size="24rpx" tone="muted" />
        </view>
      </view>

      <view class="info-kv">
        <text class="info-kv__label">赛制规格</text>
        <text class="info-kv__val">{{ formatSpecLabel }}</text>
      </view>

      <view class="info-kv">
        <text class="info-kv__label">费用说明</text>
        <text class="info-kv__val">{{ feeLabel || "费用待确认" }}</text>
      </view>

      <view class="info-kv">
        <text class="info-kv__label">报名状态</text>
        <text class="info-kv__val">{{ countdownText || "报名进行中" }}</text>
      </view>

      <template v-if="!isPickupMatch">
        <view class="info-kv">
          <text class="info-kv__label">{{ homeTeamLabel }} 球服</text>
          <view class="info-kit">
            <KitPieceIcons
              :shirt-color="homeKitColors.shirt"
              :shorts-color="homeKitColors.shorts"
              :socks-color="homeKitColors.socks"
              size="sm"
            />
            <text class="info-kv__val">{{ homeKit.summary }}</text>
          </view>
        </view>
        <view class="info-kv">
          <text class="info-kv__label">{{ displayOpponentLabel }} 球服</text>
          <view class="info-kit">
            <KitPieceIcons
              :shirt-color="awayKitColors.shirt"
              :shorts-color="awayKitColors.shorts"
              :socks-color="awayKitColors.socks"
              size="sm"
            />
            <text class="info-kv__val">{{ awayKit.summary }}</text>
          </view>
        </view>
      </template>

      <view v-else-if="hasPickupKitColors" class="info-kv">
        <text class="info-kv__label">球服颜色</text>
        <view class="info-kit">
          <KitPieceIcons v-if="homeKitColors.shirt" :shirt-color="homeKitColors.shirt" size="sm" />
          <text class="info-kv__val">{{ homeKitColors.shirt ? homeKit.summary : "待定" }}</text>
          <text class="info-kit__sep">/</text>
          <KitPieceIcons v-if="awayKitColors.shirt" :shirt-color="awayKitColors.shirt" size="sm" />
          <text class="info-kv__val">{{ awayKitColors.shirt ? awayKit.summary : "待定" }}</text>
        </view>
      </view>
    </view>

    <view class="info-card">
      <view class="info-card__head">
        <text class="info-card__title">比赛说明</text>
      </view>
      <view v-if="descriptionLines.length" class="desc-list">
        <view v-for="(line, idx) in descriptionLines" :key="idx" class="desc-item">
          <text class="desc-item__dot">•</text>
          <text class="desc-item__text">{{ line }}</text>
        </view>
      </view>
      <text v-else class="desc-empty">发起人暂未补充说明，请提前 15 分钟到场热身。</text>
    </view>

    <!-- 联系主队队长（复用 MatchCaptainContact） -->
    <slot name="captain" />
  </view>
</template>

<style scoped>
.info-tab {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.info-card {
  background: #ffffff;
  border-radius: 32rpx;
  padding: 32rpx;
  box-shadow: 0 8rpx 32rpx rgba(31, 41, 88, 0.055);
  box-sizing: border-box;
}

.info-card__head {
  margin-bottom: 14rpx;
}

.info-card__title {
  font-size: 32rpx;
  font-weight: 700;
  color: #111827;
}

.info-kv {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 28rpx;
  padding: 22rpx 0;
  border-bottom: 2rpx solid #eef1f6;
}

.info-kv:last-child {
  border-bottom: 0;
  padding-bottom: 4rpx;
}

.info-kv--pressed {
  opacity: 0.75;
}

.info-kv__label {
  color: #64748b;
  font-size: 27rpx;
  flex-shrink: 0;
}

.info-kv__val {
  color: #111827;
  font-size: 27rpx;
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}

.info-kv__link {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6rpx;
  min-width: 0;
  flex: 1;
}

.info-kv__val--link {
  color: #119844;
}

.info-kit {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10rpx;
  flex-wrap: wrap;
}

.info-kit__sep {
  color: #94a3b8;
  font-size: 24rpx;
  font-weight: 500;
}

.desc-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  padding-top: 6rpx;
}

.desc-item {
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
}

.desc-item__dot {
  color: #16b954;
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1.5;
}

.desc-item__text {
  flex: 1;
  font-size: 27rpx;
  line-height: 1.58;
  color: #334155;
  overflow-wrap: anywhere;
}

.desc-empty {
  display: block;
  padding-top: 8rpx;
  font-size: 26rpx;
  line-height: 1.55;
  color: #64748b;
}
</style>
