<script setup lang="ts">
import { computed } from "vue";
import MatchFeedCard, { type MatchFeedAvatar, type MatchFeedBadge } from "@/components/MatchFeedCard.vue";
import { resolveAvatarBgColor } from "@/pages/home/homeRedesignState";
import type { HallMatchCardViewModel } from "../hallMatchState";

// 微信约球大厅卡片：复用共享 MatchFeedCard，与首页赛事列表视觉与交互完全统一。
const props = defineProps<{ card: HallMatchCardViewModel }>();
const emit = defineEmits<{ (event: "matchTap", card: HallMatchCardViewModel): void }>();

const badges = computed<MatchFeedBadge[]>(() => {
  const list: MatchFeedBadge[] = [
    { label: props.card.kindLabel, tone: props.card.kindTone === "blue" ? "primary" : "green" },
  ];
  if (props.card.opponentStateLabel) {
    const tone = props.card.opponentStateTone === "green"
      ? "green"
      : props.card.opponentStateTone === "muted"
        ? "muted"
        : "warning";
    list.push({ label: props.card.opponentStateLabel, tone });
  }
  const extra = props.card.formatLabel || props.card.hostTeamName;
  if (extra) list.push({ label: extra, tone: "muted" });
  return list;
});

const primaryBar = computed(() => props.card.progressBars[0] ?? null);
const secondaryBars = computed(() => props.card.progressBars.slice(1));

const avatars = computed<MatchFeedAvatar[]>(() => {
  const raw = primaryBar.value?.avatars ?? [];
  return raw.slice(0, 5).map((av, idx) => ({
    id: av.id ?? idx,
    initial: Array.from(av.name || "球")[0] || "球",
    avatarUrl: av.avatarUrl || "",
    bgColor: resolveAvatarBgColor(av.tone || av.id || idx),
  }));
});

const progressInfo = computed(() => {
  const bar = primaryBar.value;
  if (!props.card.showProgress || !bar) {
    return {
      text: props.card.progressLabel || (props.card.hostTeamName ? `发起方：${props.card.hostTeamName}` : "欢迎加入本场约球"),
      pct: 0,
      showBar: false,
      ready: true,
    };
  }
  const joined = bar.joined;
  const required = bar.required ?? 0;
  const max = bar.max ?? 0;
  const denom = max > 0 ? max : Math.max(required, joined, 1);
  const pct = Math.min(100, Math.round((joined / denom) * 100));
  const ready = required <= 0 || joined >= required;
  let suffix = "";
  if (max > 0 && joined >= max) suffix = " · 已满员";
  else if (required > 0 && joined < required) suffix = ` · 差${required - joined}人成行`;
  else if (max > 0) suffix = ` · 剩${max - joined}位`;
  else if (required > 0) suffix = " · 已成行";
  const prefix = bar.key === "host" ? "主队 " : bar.key === "guest" ? "客队 " : "";
  const count = max > 0 ? `${joined}/${max}` : `${joined}人`;
  return {
    text: `${prefix}已报 ${count}${suffix}`,
    pct,
    showBar: denom > 0,
    ready,
  };
});

const ctaVariant = computed<"primary" | "joined" | "muted">(() => {
  if (props.card.actionKind === "view") return "muted";
  return "primary";
});

const ctaLabel = computed(() => {
  if (props.card.actionKind === "view") return "查看详情";
  return props.card.actionLabel || "去报名";
});
</script>

<template>
  <MatchFeedCard
    :id="card.id"
    :title="card.title"
    :venue="card.venue"
    :month-day="card.dateBlock.monthDay"
    :time-label="card.dateBlock.timeLabel"
    :cover-url="card.coverImageUrl"
    :badges="badges"
    :avatars="avatars"
    :progress-text="progressInfo.text"
    :progress-pct="progressInfo.pct"
    :show-progress-bar="progressInfo.showBar"
    :is-ready="progressInfo.ready"
    :cta-label="ctaLabel"
    :cta-variant="ctaVariant"
    @tap-card="emit('matchTap', card)"
  >
    <template v-if="secondaryBars.length || card.capacityHint" #extra>
      <view v-for="bar in secondaryBars" :key="bar.key" class="hall-extra-row">
        <text class="hall-extra-row__label">{{ bar.key === "guest" ? "客队报名" : bar.label }}</text>
        <text class="hall-extra-row__val">{{ bar.max ? `${bar.joined}/${bar.max} 人` : `${bar.joined} 人` }}</text>
      </view>
      <view v-if="card.capacityHint" class="hall-capacity-hint">
        <text class="hall-capacity-hint__text">{{ card.capacityHint }}</text>
      </view>
    </template>
  </MatchFeedCard>
</template>

<style scoped>
.hall-extra-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12rpx;
  border-top: 2rpx dashed #eef1f8;
  font-size: 22rpx;
}

.hall-extra-row__label {
  color: #64748b;
  font-weight: 500;
}

.hall-extra-row__val {
  color: #1b2234;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.hall-capacity-hint {
  padding: 10rpx 16rpx;
  border-radius: 16rpx;
  background: #f4f6fc;
}

.hall-capacity-hint__text {
  color: #64748b;
  font-size: 22rpx;
  line-height: 1.45;
}
</style>
