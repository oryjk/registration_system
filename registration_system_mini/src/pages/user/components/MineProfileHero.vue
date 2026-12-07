<script setup lang="ts">
// #ifdef MP-WEIXIN
import ActivityTrophyIcon from "@/components/ui/ActivityTrophyIcon.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
// #endif
import { useMinioImages } from "@/composables/useMinioImages";
import { computed, ref, watch } from "vue";
import type { BackendUser } from "@/types/backend";
import type { MineAttendanceTierBadge } from "../mineAttendanceState";
import AppButton from "@/components/ui/AppButton.vue";
import { needsProfileCompletion } from "@/utils/profileCompletion";

const { minioImageSrc } = useMinioImages();

const props = defineProps<{
  currentUser: BackendUser | null;
  displayName: string;
  teamJoinedDaysLabel?: string;
  currentTeamName?: string;
  currentTeamRoleLabel?: string;
  tierBadge?: MineAttendanceTierBadge | null;
}>();

const avatarLoadFailed = ref(false);

watch(() => props.currentUser?.avatar_url, () => {
  avatarLoadFailed.value = false;
});

const showProfileCompletionHint = computed(() => needsProfileCompletion(props.currentUser));
const userInitial = computed(() => (props.displayName || "我").slice(0, 1));
const mpProfileSubtitle = computed(() => {
  if (!props.currentUser) return "登录后查看比赛与球队";
  if (props.currentTeamName) {
    return props.currentTeamRoleLabel
      ? `当前球队：${props.currentTeamName} · ${props.currentTeamRoleLabel}`
      : `当前球队：${props.currentTeamName}`;
  }
  return props.teamJoinedDaysLabel ? `加入球队 ${props.teamJoinedDaysLabel}` : "暂未加入球队 · 记录每一次上场";
});

const emit = defineEmits<{
  (event: "editProfile"): void;
  (event: "completeProfile"): void;
  (event: "login"): void;
  (event: "logout"): void;
  (event: "openHonor"): void;
}>();
</script>

<template>
  <view class="mine-profile-hero ui-card-panel">
    <!-- #ifdef MP-WEIXIN -->
    <view class="profile-row">
      <view v-if="currentUser" class="profile-user-left">
        <view class="profile-avatar profile-avatar--signed">
          <image
            v-if="currentUser.avatar_url && !avatarLoadFailed"
            :src="minioImageSrc(currentUser.avatar_url)"
            mode="aspectFill"
            @error="minioImageSrc(currentUser.avatar_url) && (avatarLoadFailed = true)"
          />
          <text v-else class="profile-avatar-initial">{{ userInitial }}</text>
        </view>
        <view class="profile-copy">
          <view class="profile-name-row">
            <text class="profile-name">{{ displayName }}</text>
            <view
              v-if="tierBadge"
              class="profile-tier-pill"
              @tap="emit('openHonor')"
            >
              <ActivityTrophyIcon size="20rpx" />
              <text class="profile-tier-pill__text">{{ tierBadge.label }}</text>
            </view>
          </view>
          <text class="profile-meta">{{ mpProfileSubtitle }}</text>
        </view>
      </view>
      <view v-else class="profile-guest-copy">
        <text class="profile-guest-title">终于等到你</text>
        <text class="profile-guest-sub">约球开踢，一呼百应</text>
      </view>
      <button
        v-if="currentUser"
        class="profile-pill-btn"
        hover-class="profile-pill-btn--pressed"
        :hover-stay-time="100"
        @tap="emit('editProfile')"
        aria-label="编辑资料"
      >
        <text>编辑资料</text>
      </button>
      <button
        v-else
        class="profile-pill-btn"
        hover-class="profile-pill-btn--pressed"
        :hover-stay-time="100"
        @tap="emit('login')"
        aria-label="登录或注册"
      >
        <text>登录 | 注册</text>
      </button>
    </view>
    <button
      v-if="currentUser && showProfileCompletionHint"
      class="profile-complete"
      hover-class="profile-complete--pressed"
      :hover-stay-time="100"
      @tap="emit('completeProfile')"
    >
      <text>完善头像和昵称，让队友更快认出你</text>
      <AppIcon name="chevron-right" size="var(--ui-icon-sm)" tone="muted" />
    </button>
    <!-- #endif -->

    <!-- #ifndef MP-WEIXIN -->
    <view class="profile-row">
      <view class="profile-avatar">
        <image v-if="currentUser?.avatar_url && !avatarLoadFailed" :src="minioImageSrc(currentUser.avatar_url)" mode="aspectFill" @error="minioImageSrc(currentUser.avatar_url) && (avatarLoadFailed = true)" />
        <wd-icon v-else name="user" size="48rpx" color="var(--ui-color-text-muted)" />
      </view>
      <view class="profile-copy">
        <text class="profile-name">{{ currentUser ? displayName : '欢迎来到约球开踢' }}</text>
        <text class="profile-meta">{{ currentUser ? (teamJoinedDaysLabel ? '加入球队 ' + teamJoinedDaysLabel : '记录每一次上场') : '登录后查看比赛与球队' }}</text>
      </view>
      <button v-if="currentUser" class="profile-edit ui-subtle-control" @tap="emit('editProfile')" aria-label="编辑资料">
        <wd-icon name="edit" size="28rpx" />
        <text>编辑</text>
      </button>
      <AppButton v-else size="sm" @click="emit('login')">登录</AppButton>
    </view>
    <button v-if="currentUser && showProfileCompletionHint" class="profile-complete" @tap="emit('completeProfile')">
      <text>完善头像和昵称</text>
      <wd-icon name="arrow-right" size="24rpx" />
    </button>
    <!-- #endif -->
  </view>
</template>
<style scoped>
@import "@/styles/list-surfaces.css";

.mine-profile-hero { padding: 28rpx; border: var(--ui-border-default); border-radius: var(--ui-radius-card); background: var(--ui-color-surface); }
.profile-row { display:flex; align-items:center; gap:20rpx; }
.profile-avatar { width:100rpx; height:100rpx; flex-shrink:0; border-radius:50%; overflow:hidden; display:flex; align-items:center; justify-content:center; background:var(--ui-color-neutral-bg); }
.profile-avatar image { width:100%; height:100%; }
.profile-copy { flex:1; min-width:0; }
.profile-name { display:block; color:var(--ui-color-text); font-size:34rpx; font-weight:600; overflow-wrap:anywhere; }
.profile-meta { display:block; margin-top:10rpx; color:var(--ui-color-text-muted); font-size:22rpx; line-height:1.5; }
.profile-edit { display:flex; align-items:center; gap:6rpx; padding:12rpx 16rpx; margin:0; background:var(--ui-color-accent-soft); color:var(--ui-color-accent-deep); border:0; border-radius:var(--ui-radius-round); font-size:22rpx; line-height:1.4; flex-shrink:0; }
.profile-edit::after,.profile-complete::after { border:0; }
.profile-complete { margin:20rpx 0 0; padding:16rpx 0 0; display:flex; align-items:center; justify-content:space-between; border:0; border-top:var(--ui-border-default); border-radius:0; background:transparent; color:var(--ui-color-accent-deep); font-size:24rpx; line-height:1.5; }


/* #ifdef MP-WEIXIN */
.mine-profile-hero {
  padding: 12rpx 4rpx 28rpx;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.profile-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}

.profile-user-left {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 22rpx;
}

.profile-guest-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.profile-guest-title {
  color: #1f2b48;
  font-size: 42rpx;
  font-weight: 700;
  line-height: 1.2;
}

.profile-guest-sub {
  color: #4f5f82;
  font-size: 26rpx;
  font-weight: 500;
  line-height: 1.35;
}

.profile-avatar {
  width: 100rpx;
  height: 100rpx;
  border-radius: 50%;
  border: 4rpx solid rgba(255, 255, 255, 0.92);
  background: #e8f8ee;
  box-shadow: 0 8rpx 22rpx rgba(67, 86, 178, 0.16);
}

.profile-avatar--signed {
  border: 4rpx solid rgba(255, 255, 255, 0.95);
  background: linear-gradient(135deg, #5268f7 0%, #3b4fe0 100%);
}

.profile-avatar-initial {
  color: #ffffff;
  font-size: 38rpx;
  font-weight: 700;
  line-height: 1;
}

.profile-name-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
}

.profile-name {
  font-size: 36rpx;
  font-weight: 700;
  color: #1b2540;
  line-height: 1.2;
}

.profile-tier-pill {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;
  padding: 2rpx 12rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.72);
  color: #137a3a;
  font-size: 20rpx;
  font-weight: 600;
  line-height: 1.35;
  flex-shrink: 0;
}

.profile-tier-pill__text {
  color: inherit;
}

.profile-meta {
  margin-top: 8rpx;
  color: #4f5f82;
  font-size: 24rpx;
  font-weight: 500;
  line-height: 1.35;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.profile-pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  height: 68rpx;
  padding: 0 30rpx;
  margin: 0;
  border: 0;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.96);
  color: #137a3a;
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1;
  box-shadow: 0 8rpx 22rpx rgba(67, 86, 178, 0.12);
}

.profile-pill-btn::after {
  border: 0;
}

.profile-pill-btn--pressed {
  opacity: 0.84;
}

.profile-complete {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 68rpx;
  gap: 12rpx;
  margin-top: 20rpx;
  padding: 10rpx 22rpx;
  border: 0;
  border-radius: 22rpx;
  background: rgba(255, 255, 255, 0.78);
  color: #137a3a;
  font-size: 23rpx;
  font-weight: 600;
}

.profile-complete--pressed {
  background: rgba(255, 255, 255, 0.94);
}
/* #endif */
</style>
