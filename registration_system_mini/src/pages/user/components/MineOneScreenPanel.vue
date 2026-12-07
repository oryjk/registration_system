<script setup lang="ts">
import { computed } from "vue";
import { MINI_PROGRAM_VERSION } from "@/config/generatedMiniProgramVersion";
import type { MineAttendanceSummaryViewModel, MineAttendanceTab } from "../mineAttendanceState";

const props = defineProps<{
  isLoggedIn: boolean;
  teamName?: string;
  teamCount: number;
  matchCount: number;
  attendanceSummary: MineAttendanceSummaryViewModel;
  walletBalanceLabel: string;
  showWallet: boolean;
  unreadCount: number;
  settingsVisible: boolean;
  impersonationVisible: boolean;
  impersonating: boolean;
}>();

const emit = defineEmits<{
  (event: "openMatches"): void;
  (event: "openStats", tab: MineAttendanceTab): void;
  (event: "openTeamPrimary"): void;
  (event: "openTeamManage"): void;
  (event: "openHonor"): void;
  (event: "openBilling"): void;
  (event: "openNotifications"): void;
  (event: "openHelp"): void;
  (event: "openContactDeveloper"): void;
  (event: "openSettings"): void;
  (event: "logout"): void;
  (event: "toggleTools"): void;
}>();

interface ServiceTile {
  key: string;
  label: string;
  sub?: string;
  iconClass: string;
  badge?: string;
  activeDot?: boolean;
  onTap: () => void;
}

const matchSubLabel = computed(() => {
  if (!props.isLoggedIn) return "查看报名记录";
  return props.matchCount > 0 ? `${props.matchCount} 场近期` : "全部比赛";
});

const statsSubLabel = computed(() => {
  if (!props.isLoggedIn) return "出勤与活跃榜";
  const count = props.attendanceSummary.yearAttendedLabel;
  if (count && count !== "--") return `今年 ${count} 场`;
  return "出勤与活跃榜";
});

const teamSubLabel = computed(() => {
  if (!props.isLoggedIn) return "加入或切换";
  if (props.teamName) return props.teamCount >= 2 ? `${props.teamName} · 切换` : props.teamName;
  return "加入或建队";
});

const serviceTiles = computed<ServiceTile[]>(() => {
  const tiles: ServiceTile[] = [
    {
      key: "team-manage",
      label: props.teamName ? "球队管理" : "加入球队",
      iconClass: "mine-tile-icon--team",
      onTap: () => emit("openTeamManage"),
    },
    {
      key: "honor",
      label: "年度荣誉",
      iconClass: "mine-tile-icon--honor",
      onTap: () => emit("openHonor"),
    },
  ];
  if (props.showWallet) {
    tiles.push({
      key: "wallet",
      label: "钱包余额",
      sub: props.isLoggedIn ? props.walletBalanceLabel : undefined,
      iconClass: "mine-tile-icon--wallet",
      onTap: () => emit("openBilling"),
    });
  }
  tiles.push(
    {
      key: "notifications",
      label: "消息中心",
      iconClass: "mine-tile-icon--bell",
      badge: props.unreadCount > 0 ? (props.unreadCount > 99 ? "99+" : String(props.unreadCount)) : undefined,
      onTap: () => emit("openNotifications"),
    },
    {
      key: "help",
      label: "使用帮助",
      iconClass: "mine-tile-icon--help",
      onTap: () => emit("openHelp"),
    },
    {
      key: "contact",
      label: "联系开发者",
      iconClass: "mine-tile-icon--contact",
      onTap: () => emit("openContactDeveloper"),
    },
  );
  if (props.isLoggedIn && props.settingsVisible) {
    tiles.push({
      key: "settings",
      label: "设置",
      iconClass: "mine-tile-icon--settings",
      onTap: () => emit("openSettings"),
    });
  }
  if (props.isLoggedIn) {
    tiles.push({
      key: "logout",
      label: "退出登录",
      iconClass: "mine-tile-icon--logout",
      onTap: () => emit("logout"),
    });
  }
  if (props.isLoggedIn && props.impersonationVisible) {
    tiles.push({
      key: "impersonation",
      label: "身份切换",
      iconClass: "mine-tile-icon--tools",
      activeDot: props.impersonating,
      onTap: () => emit("toggleTools"),
    });
  }
  return tiles;
});
</script>

<template>
  <view class="mine-one-screen">
    <!-- 核心快捷卡（参考图顶部悬浮白卡，3列一屏直达核心场景） -->
    <view class="mine-core-card">
      <view class="mine-core-item" hover-class="mine-item--pressed" :hover-stay-time="100" @tap="emit('openMatches')">
        <view class="mine-core-icon mine-core-icon--matches" aria-hidden="true" />
        <text class="mine-core-label">我的比赛</text>
        <text class="mine-core-sub">{{ matchSubLabel }}</text>
      </view>
      <view class="mine-core-item" hover-class="mine-item--pressed" :hover-stay-time="100" @tap="emit('openStats', 'records')">
        <view class="mine-core-icon mine-core-icon--stats" aria-hidden="true" />
        <text class="mine-core-label">出勤统计</text>
        <text class="mine-core-sub">{{ statsSubLabel }}</text>
      </view>
      <view class="mine-core-item" hover-class="mine-item--pressed" :hover-stay-time="100" @tap="emit('openTeamPrimary')">
        <view class="mine-core-icon mine-core-icon--team" aria-hidden="true" />
        <text class="mine-core-label">我的球队</text>
        <text class="mine-core-sub">{{ teamSubLabel }}</text>
      </view>
    </view>

    <!-- 更多服务 3 列宫格卡片 -->
    <view class="mine-services-card">
      <text class="mine-services-title">更多服务</text>
      <view class="mine-services-grid">
        <view
          v-for="tile in serviceTiles"
          :key="tile.key"
          class="mine-service-tile"
          hover-class="mine-item--pressed"
          :hover-stay-time="100"
          @tap="tile.onTap"
        >
          <view class="mine-tile-icon-wrap">
            <view class="mine-tile-icon" :class="tile.iconClass" aria-hidden="true" />
            <text v-if="tile.badge" class="mine-tile-badge">{{ tile.badge }}</text>
            <view v-else-if="tile.activeDot" class="mine-tile-dot" aria-hidden="true" />
          </view>
          <text class="mine-tile-label">{{ tile.label }}</text>
          <text v-if="tile.sub" :class="['mine-tile-sub', tile.sub.startsWith('-') ? 'mine-tile-sub--debt' : '']">{{ tile.sub }}</text>
        </view>
      </view>
    </view>

    <!-- 底部品牌字样 + 版本号（与参考图一致） -->
    <view class="mine-brand-footer" aria-hidden="true">
      <text class="mine-brand-name">约球开踢</text>
      <text class="mine-brand-version">v{{ MINI_PROGRAM_VERSION }}</text>
    </view>
  </view>
</template>

<style scoped>
.mine-one-screen {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.mine-core-card {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding: 30rpx 12rpx 26rpx;
  border-radius: 32rpx;
  background: #ffffff;
  box-shadow: 0 12rpx 34rpx rgba(42, 56, 128, 0.065);
}

.mine-core-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  padding: 6rpx 8rpx;
  border-radius: 20rpx;
  min-width: 0;
}

.mine-item--pressed {
  opacity: 0.72;
}

.mine-core-icon {
  width: 68rpx;
  height: 68rpx;
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
}

.mine-core-label {
  color: #1f2937;
  font-size: 27rpx;
  font-weight: 600;
  line-height: 1.2;
}

.mine-core-sub {
  max-width: 100%;
  overflow: hidden;
  color: #8c96ad;
  font-size: 20rpx;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.mine-services-card {
  padding: 30rpx 16rpx 36rpx;
  border-radius: 32rpx;
  background: #ffffff;
  box-shadow: 0 12rpx 34rpx rgba(42, 56, 128, 0.06);
}

.mine-services-title {
  display: block;
  padding: 0 16rpx 28rpx;
  color: #1f2937;
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1.25;
}

.mine-services-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  row-gap: 34rpx;
  column-gap: 8rpx;
}

.mine-service-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  padding: 4rpx 6rpx;
  min-width: 0;
}

.mine-tile-icon-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 60rpx;
  height: 60rpx;
}

.mine-tile-icon {
  width: 56rpx;
  height: 56rpx;
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
}

.mine-tile-badge {
  position: absolute;
  top: -8rpx;
  right: -18rpx;
  min-width: 30rpx;
  height: 30rpx;
  padding: 0 8rpx;
  border-radius: 999rpx;
  background: #ef4444;
  color: #ffffff;
  font-size: 18rpx;
  font-weight: 700;
  line-height: 30rpx;
  text-align: center;
  box-sizing: border-box;
  border: 2rpx solid #ffffff;
}

.mine-tile-dot {
  position: absolute;
  top: -2rpx;
  right: -2rpx;
  width: 14rpx;
  height: 14rpx;
  border-radius: 999rpx;
  background: #f59e0b;
  border: 2rpx solid #ffffff;
}

.mine-tile-label {
  color: #2c364c;
  font-size: 25rpx;
  font-weight: 500;
  line-height: 1.25;
  text-align: center;
}

.mine-tile-sub {
  margin-top: -4rpx;
  color: #137a3a;
  font-size: 20rpx;
  font-weight: 600;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.mine-tile-sub--debt {
  color: #dc2626;
}

.mine-brand-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  padding: 20rpx 0 8rpx;
}

.mine-brand-name {
  color: #16b954;
  font-size: 32rpx;
  font-weight: 800;
  font-style: italic;
  letter-spacing: 3rpx;
  opacity: 0.78;
}

.mine-brand-version {
  color: #8c96ad;
  font-size: 22rpx;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

/* 统一鲜活草坪绿 (#16b954) + 暖橙 (#ff8a3d) 双色矢量图标（SVG data-URI，零包体积、双端高清） */
.mine-core-icon--matches {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 40 40%22 fill=%22none%22%3E%3Ccircle cx=%2219%22 cy=%2219%22 r=%2214%22 fill=%22%2316b954%22/%3E%3Cpath d=%22M19 9l4.5 3.4-1.7 5.4h-5.6l-1.7-5.4L19 9z%22 fill=%22%23ffffff%22/%3E%3Cpath d=%22M19 5v4M29 14l-5.5-1.6M26 27l-4.2-9.2M12 27l4.2-9.2M9 14l5.5-1.6%22 stroke=%22%23dcfce7%22 stroke-width=%221.8%22 stroke-linecap=%22round%22/%3E%3Ccircle cx=%2229%22 cy=%2228%22 r=%227%22 fill=%22%23ff8a3d%22 stroke=%22%23ffffff%22 stroke-width=%222%22/%3E%3Cpath d=%22M26.5 28.2l1.8 1.8 3.4-3.6%22 stroke=%22%23ffffff%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E");
}

.mine-core-icon--stats {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 40 40%22 fill=%22none%22%3E%3Crect x=%225%22 y=%228%22 width=%2226%22 height=%2224%22 rx=%225%22 fill=%22%2316b954%22/%3E%3Crect x=%2210%22 y=%224%22 width=%223.5%22 height=%227%22 rx=%221.75%22 fill=%22%234ade80%22/%3E%3Crect x=%2222.5%22 y=%224%22 width=%223.5%22 height=%227%22 rx=%221.75%22 fill=%22%234ade80%22/%3E%3Crect x=%2210%22 y=%2222%22 width=%223.5%22 height=%226%22 rx=%221.5%22 fill=%22%23ffffff%22/%3E%3Crect x=%2216%22 y=%2217%22 width=%223.5%22 height=%2211%22 rx=%221.5%22 fill=%22%23ffffff%22/%3E%3Crect x=%2222%22 y=%2213%22 width=%223.5%22 height=%2215%22 rx=%221.5%22 fill=%22%23ffffff%22/%3E%3Ccircle cx=%2230%22 cy=%2228%22 r=%227%22 fill=%22%23ff8a3d%22 stroke=%22%23ffffff%22 stroke-width=%222%22/%3E%3Cpath d=%22M30 24.5l1 2.2 2.4.3-1.8 1.7.4 2.3-2-1.1-2 1.1.4-2.3-1.8-1.7 2.4-.3 1-2.2z%22 fill=%22%23ffffff%22/%3E%3C/svg%3E");
}

.mine-core-icon--team {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 40 40%22 fill=%22none%22%3E%3Cpath d=%22M19 5l12 4.5v9.8c0 7.4-5.1 13.6-12 15.7-6.9-2.1-12-8.3-12-15.7V9.5L19 5z%22 fill=%22%2316b954%22/%3E%3Ccircle cx=%2219%22 cy=%2216%22 r=%223.6%22 fill=%22%23ffffff%22/%3E%3Cpath d=%22M13 24.5c0-2.8 2.7-4.5 6-4.5s6 1.7 6 4.5%22 fill=%22%23ffffff%22/%3E%3Ccircle cx=%2230%22 cy=%2228%22 r=%227%22 fill=%22%23ff8a3d%22 stroke=%22%23ffffff%22 stroke-width=%222%22/%3E%3Cpath d=%22M27.5 28h5M30 25.5v5%22 stroke=%22%23ffffff%22 stroke-width=%222%22 stroke-linecap=%22round%22/%3E%3C/svg%3E");
}

.mine-tile-icon--team {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22 fill=%22none%22%3E%3Cpath d=%22M15 4l10 3.8v7.7c0 5.8-4.1 10.8-10 12.5-5.9-1.7-10-6.7-10-12.5V7.8L15 4z%22 fill=%22%2316b954%22/%3E%3Cpath d=%22M11 14h8M11 18h5%22 stroke=%22%23ffffff%22 stroke-width=%222.2%22 stroke-linecap=%22round%22/%3E%3Ccircle cx=%2224%22 cy=%2222%22 r=%225%22 fill=%22%23ff8a3d%22/%3E%3Ccircle cx=%2224%22 cy=%2222%22 r=%221.8%22 fill=%22%23ffffff%22/%3E%3C/svg%3E");
}

.mine-tile-icon--honor {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22 fill=%22none%22%3E%3Cpath d=%22M16 4l3.5 7.2 8 1.2-5.8 5.6 1.4 8-7.1-3.8-7.1 3.8 1.4-8-5.8-5.6 8-1.2L16 4z%22 fill=%22%2316b954%22/%3E%3Cpath d=%22M16 4l3.5 7.2 8 1.2-5.8 5.6 1.4 8-7.1-3.8V4z%22 fill=%22%23ff8a3d%22 fill-opacity=%220.88%22/%3E%3Ccircle cx=%2216%22 cy=%2215.5%22 r=%222.5%22 fill=%22%23ffffff%22/%3E%3C/svg%3E");
}

.mine-tile-icon--wallet {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22 fill=%22none%22%3E%3Crect x=%224%22 y=%227%22 width=%2222%22 height=%2218%22 rx=%224.5%22 fill=%22%2316b954%22/%3E%3Crect x=%2218%22 y=%2213%22 width=%2210%22 height=%226.5%22 rx=%223.25%22 fill=%22%23ff8a3d%22/%3E%3Ccircle cx=%2221.5%22 cy=%2216.25%22 r=%221.5%22 fill=%22%23ffffff%22/%3E%3C/svg%3E");
}

.mine-tile-icon--bell {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22 fill=%22none%22%3E%3Cpath d=%22M16 5a7.5 7.5 0 0 0-7.5 7.5v4.8L6.5 21v1.5h19V21l-2-3.7v-4.8A7.5 7.5 0 0 0 16 5z%22 fill=%22%2316b954%22/%3E%3Cpath d=%22M13 24a3 3 0 0 0 6 0h-6z%22 fill=%22%23ff8a3d%22/%3E%3Ccircle cx=%2222.5%22 cy=%229%22 r=%223.2%22 fill=%22%23ff8a3d%22/%3E%3C/svg%3E");
}

.mine-tile-icon--help {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22 fill=%22none%22%3E%3Crect x=%226%22 y=%224%22 width=%2218%22 height=%2224%22 rx=%224%22 fill=%22%2316b954%22/%3E%3Cpath d=%22M10.5 11h9M10.5 16h6%22 stroke=%22%23ffffff%22 stroke-width=%222.2%22 stroke-linecap=%22round%22/%3E%3Cpath d=%22M19 21l6-6 2.5 2.5-6 6H19V21z%22 fill=%22%23ff8a3d%22/%3E%3C/svg%3E");
}

.mine-tile-icon--contact {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22 fill=%22none%22%3E%3Crect x=%224%22 y=%226%22 width=%2222%22 height=%2216%22 rx=%224.5%22 fill=%22%2316b954%22/%3E%3Cpath d=%22M8 22v4.5l5-4.5H8z%22 fill=%22%2316b954%22/%3E%3Ccircle cx=%2211%22 cy=%2214%22 r=%221.6%22 fill=%22%23ffffff%22/%3E%3Ccircle cx=%2215.5%22 cy=%2214%22 r=%221.6%22 fill=%22%23ffffff%22/%3E%3Ccircle cx=%2220%22 cy=%2214%22 r=%221.6%22 fill=%22%23ffffff%22/%3E%3Ccircle cx=%2224.5%22 cy=%2210%22 r=%224%22 fill=%22%23ff8a3d%22/%3E%3C/svg%3E");
}

.mine-tile-icon--settings {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22 fill=%22none%22%3E%3Crect x=%225%22 y=%226%22 width=%2222%22 height=%2220%22 rx=%225%22 fill=%22%2316b954%22/%3E%3Cpath d=%22M10 13h12M10 19h12%22 stroke=%22%23ffffff%22 stroke-width=%222%22 stroke-linecap=%22round%22/%3E%3Ccircle cx=%2214%22 cy=%2213%22 r=%222.6%22 fill=%22%23ff8a3d%22/%3E%3Ccircle cx=%2219%22 cy=%2219%22 r=%222.6%22 fill=%22%23ff8a3d%22/%3E%3C/svg%3E");
}

.mine-tile-icon--logout {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22 fill=%22none%22%3E%3Crect x=%225%22 y=%225%22 width=%2214%22 height=%2222%22 rx=%224%22 fill=%22%2316b954%22/%3E%3Cpath d=%22M15 16h11M22 11.5L26.5 16 22 20.5%22 stroke=%22%23ff8a3d%22 stroke-width=%222.8%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E");
}

.mine-tile-icon--tools {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22 fill=%22none%22%3E%3Ccircle cx=%2216%22 cy=%2216%22 r=%2211%22 fill=%22%2316b954%22/%3E%3Cpath d=%22M11 14l4-4 6 6-4 4-6-6z%22 fill=%22%23ffffff%22/%3E%3Ccircle cx=%2222%22 cy=%2222%22 r=%224.5%22 fill=%22%23ff8a3d%22/%3E%3C/svg%3E");
}
</style>
