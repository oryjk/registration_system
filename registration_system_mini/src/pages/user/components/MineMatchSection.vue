<script setup lang="ts">
// #ifdef MP-WEIXIN
import AppIcon from "@/components/ui/AppIcon.vue";
// #endif
import SectionHeader from "@/components/ui/SectionHeader.vue";
import AppTag from "@/components/ui/AppTag.vue";
import type { MineMatchSummary } from "../mineTypes";

defineProps<{
  matches: MineMatchSummary[];
}>();

const emit = defineEmits<{
  (event: "openAll"): void;
  (event: "openMatch", matchId: string): void;
}>();
</script>

<template>
  <view class="mine-match-section ui-card-panel">
    <SectionHeader title="我的比赛" action-label="全部" @action="emit('openAll')" />
    <view class="mine-match-list ui-plain-panel">
      <button v-for="match in matches" :key="match.id" class="mine-match-row ui-list-row" hover-class="mine-match-row--pressed" @tap="emit('openMatch', match.id)">
        <!-- #ifdef MP-WEIXIN -->
        <view class="match-copy">
          <text class="match-title">{{ match.title }}</text>
          <view class="match-meta-row"><AppIcon name="calendar-days" size="var(--ui-icon-sm)" tone="muted" /><text>{{ match.dateLabel }}</text></view>
          <view class="match-meta-row"><AppIcon name="map-pin" size="var(--ui-icon-sm)" tone="muted" /><text>{{ match.venue }}</text></view>
        </view>
        <!-- #endif -->
        <!-- #ifndef MP-WEIXIN -->
        <view class="match-copy"><text class="match-title">{{ match.title }}</text><text class="match-meta">{{ match.dateLabel }} · {{ match.venue }}</text></view>
        <!-- #endif -->
        <view class="match-action">
          <AppTag :tone="match.statusTone" size="sm">{{ match.statusLabel }}</AppTag>
          <!-- #ifdef MP-WEIXIN -->
          <AppIcon name="chevron-right" size="var(--ui-icon-sm)" tone="muted" />
          <!-- #endif -->
          <!-- #ifndef MP-WEIXIN -->
          <wd-icon name="arrow-right" size="26rpx" color="var(--ui-color-text-muted)" />
          <!-- #endif -->
        </view>
      </button>
      <text v-if="!matches.length" class="match-empty">暂无近期比赛</text>
    </view>
  </view>
</template>
<style scoped>
@import "@/styles/list-surfaces.css";

.mine-match-section { margin-top:28rpx; }
.mine-match-list { margin-top:14rpx; border:var(--ui-border-default); border-radius:var(--ui-radius-card); background:var(--ui-color-surface); overflow:hidden; }
.mine-match-row { margin:0; width:100%; display:flex; align-items:center; gap:16rpx; padding:24rpx; border-radius:0; border:0; background:transparent; text-align:left; line-height:1.4; }
.mine-match-row::after { border:0; }
.mine-match-row + .mine-match-row { border-top:var(--ui-border-default); }
.mine-match-row--pressed { background:var(--ui-color-neutral-bg); }
.match-copy { flex:1; min-width:0; }
.match-title { display:block; font-size:28rpx; font-weight:600; color:var(--ui-color-text); overflow-wrap:anywhere; }
.match-meta { display:block; margin-top:8rpx; font-size:22rpx; color:var(--ui-color-text-muted); }
.match-action { display:flex; align-items:center; gap:6rpx; flex-shrink:0; }
.match-empty { display:block; padding:28rpx; color:var(--ui-color-text-muted); font-size:24rpx; }


/* #ifdef MP-WEIXIN */
.mine-match-section {
  margin-top: 24rpx;
  padding: 32rpx;
  border-radius: 40rpx;
  background: #ffffff;
  box-shadow: 0 12rpx 40rpx rgba(31, 41, 88, 0.06);
}
.mine-match-list { margin-top: 12rpx; border: 0; border-radius: 0; background: transparent; }
.mine-match-row { gap: 20rpx; padding: 20rpx 0; min-height: 92rpx; }
.mine-match-row + .mine-match-row { border-top: 2rpx solid #eef1f6; }
.mine-match-row--pressed { background: #f8fafc; }
.match-title { font-size: 28rpx; font-weight: 600; color: #111827; }
.match-meta { margin-top: 8rpx; font-size: 22rpx; overflow-wrap: anywhere; }
.match-action { gap: 10rpx; }
.match-empty { padding: 20rpx 0; font-size: 24rpx; }
.match-meta-row { display: flex; align-items: flex-start; gap: 8rpx; margin-top: 8rpx; color: #64748b; font-size: 22rpx; line-height: 1.5; }
.match-meta-row text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.match-action { flex-direction: column; align-items: flex-end; gap: 12rpx; }
.match-meta-row,.match-empty { color: #64748b; }
/* #endif */
</style>
