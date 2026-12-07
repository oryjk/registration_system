<script setup lang="ts">
import { computed } from "vue";
import { useOverlayPresence } from "@/components/ui/useOverlayPresence";
import { prefersReducedMotion } from "@/utils/reducedMotion";

export type TeamCenterActionKey = "current-team" | "join-team" | "create-team";

const props = defineProps<{
  visible: boolean;
  currentTeamName?: string;
  creationAllowed: boolean;
}>();

const emit = defineEmits<{
  (event: "close"): void;
  (event: "select", key: TeamCenterActionKey): void;
}>();

const { rendered, leaving } = useOverlayPresence(
  computed(() => props.visible),
  { leaveDurationMs: () => (prefersReducedMotion() ? 0 : 210) },
);

interface SheetAction {
  key: TeamCenterActionKey;
  label: string;
  sub?: string;
  tone: "emerald" | "sky" | "amber";
  iconClass: string;
  slotClass: string;
}

const actions = computed<SheetAction[]>(() => {
  const list: Array<Omit<SheetAction, "slotClass">> = [];
  if (props.currentTeamName) {
    list.push({
      key: "current-team",
      label: "当前球队",
      sub: props.currentTeamName,
      tone: "emerald",
      iconClass: "tc-orb-icon--team",
    });
  }
  list.push({
    key: "join-team",
    label: "加入已有球队",
    sub: "搜索或跟队",
    tone: "sky",
    iconClass: "tc-orb-icon--join",
  });
  if (props.creationAllowed) {
    list.push({
      key: "create-team",
      label: "创建新球队",
      sub: "自建战队",
      tone: "amber",
      iconClass: "tc-orb-icon--create",
    });
  }
  const count = list.length;
  return list.map((item, idx) => {
    let slotClass = "tc-action--center";
    if (count === 3) {
      slotClass = idx === 0 ? "tc-action--left" : idx === 1 ? "tc-action--center" : "tc-action--right";
    } else if (count === 2) {
      slotClass = idx === 0 ? "tc-action--pair-left" : "tc-action--pair-right";
    }
    return { ...item, slotClass };
  });
});

function handleClose() {
  if (!props.visible) return;
  emit("close");
}

function handleSelect(key: TeamCenterActionKey) {
  if (!rendered.value || leaving.value) return;
  emit("close");
  emit("select", key);
}
</script>

<template>
  <view
    v-if="rendered"
    :class="[
      'tc-overlay',
      visible && !leaving ? 'tc-overlay--open' : '',
      leaving ? 'tc-overlay--closing' : '',
    ]"
    @tap="handleClose"
  >
    <view class="tc-backdrop" />
    <view class="tc-stage" @tap.stop>
      <view class="tc-actions">
        <view
          v-for="item in actions"
          :key="item.key"
          :class="['tc-action', item.slotClass]"
          hover-class="tc-action--pressed"
          :hover-stay-time="100"
          @tap="handleSelect(item.key)"
        >
          <view :class="['tc-orb', `tc-orb--${item.tone}`]">
            <view :class="['tc-orb-icon', item.iconClass]" aria-hidden="true" />
          </view>
          <text class="tc-label">{{ item.label }}</text>
          <text v-if="item.sub" class="tc-sub">{{ item.sub }}</text>
        </view>
      </view>
      <view
        class="tc-close"
        hover-class="tc-close--pressed"
        :hover-stay-time="100"
        role="button"
        aria-label="关闭球队中心"
        @tap="handleClose"
      >
        <view class="tc-close-icon" aria-hidden="true" />
      </view>
    </view>
  </view>
</template>

<style scoped>
.tc-overlay {
  position: fixed;
  inset: 0;
  z-index: 68;
  opacity: 0;
  pointer-events: none;
  transition: opacity 210ms ease;
}

.tc-overlay--open {
  opacity: 1;
  pointer-events: auto;
}

.tc-overlay--closing {
  opacity: 0;
  pointer-events: auto;
}

.tc-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.56);
  backdrop-filter: blur(14rpx);
}

.tc-stage {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(44rpx + env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
}

.tc-actions {
  position: relative;
  width: 100%;
  height: 320rpx;
  pointer-events: none;
}

.tc-action {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  width: 204rpx;
  text-align: center;
  opacity: 0;
  transform: translateY(72rpx) scale(0.78);
  transition:
    opacity 220ms ease,
    transform 280ms cubic-bezier(0.34, 1.38, 0.64, 1);
  pointer-events: none;
}

.tc-overlay--open .tc-action {
  opacity: 1;
  transform: translateY(0) scale(1);
  pointer-events: auto;
}

.tc-action--pressed {
  opacity: 0.82;
}

.tc-action--left {
  left: 44rpx;
  bottom: 24rpx;
  transition-delay: 20ms;
}

.tc-action--center {
  left: 50%;
  bottom: 112rpx;
  transform: translateX(-50%) translateY(72rpx) scale(0.78);
  transition-delay: 70ms;
}

.tc-overlay--open .tc-action--center {
  transform: translateX(-50%) translateY(0) scale(1);
}

.tc-action--right {
  right: 44rpx;
  bottom: 24rpx;
  transition-delay: 120ms;
}

.tc-action--pair-left {
  left: 116rpx;
  bottom: 64rpx;
  transition-delay: 30ms;
}

.tc-action--pair-right {
  right: 116rpx;
  bottom: 64rpx;
  transition-delay: 90ms;
}

.tc-orb {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 120rpx;
  height: 120rpx;
  border-radius: 999rpx;
  box-shadow: 0 16rpx 36rpx rgba(15, 23, 42, 0.28);
}

.tc-orb--emerald {
  background: #16b954;
}

.tc-orb--sky {
  background: #0ea5e9;
}

.tc-orb--amber {
  background: #f97316;
}

.tc-orb-icon {
  width: 56rpx;
  height: 56rpx;
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
}

.tc-orb-icon--team {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22 fill=%22none%22%3E%3Cpath d=%22M16 4l10 3.8v7.8c0 6-4.1 11-10 12.8-5.9-1.8-10-6.8-10-12.8V7.8L16 4z%22 fill=%22%23ffffff%22/%3E%3Ccircle cx=%2216%22 cy=%2213.5%22 r=%222.8%22 fill=%22%2316b954%22/%3E%3Cpath d=%22M11.2 20.5c0-2.3 2.1-3.7 4.8-3.7s4.8 1.4 4.8 3.7%22 fill=%22%2316b954%22/%3E%3C/svg%3E");
}

.tc-orb-icon--join {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22 fill=%22none%22%3E%3Ccircle cx=%2214.5%22 cy=%2214.5%22 r=%227.5%22 stroke=%22%23ffffff%22 stroke-width=%223%22/%3E%3Cpath d=%22M20.2 20.2L26.5 26.5%22 stroke=%22%23ffffff%22 stroke-width=%223.2%22 stroke-linecap=%22round%22/%3E%3Cpath d=%22M11.8 14.5h5.4M14.5 11.8v5.4%22 stroke=%22%23ffffff%22 stroke-width=%222.4%22 stroke-linecap=%22round%22/%3E%3C/svg%3E");
}

.tc-orb-icon--create {
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22 fill=%22none%22%3E%3Cpath d=%22M16 4l10 3.8v7.8c0 6-4.1 11-10 12.8-5.9-1.8-10-6.8-10-12.8V7.8L16 4z%22 stroke=%22%23ffffff%22 stroke-width=%222.6%22 stroke-linejoin=%22round%22/%3E%3Cpath d=%22M12 15.5h8M16 11.5v8%22 stroke=%22%23ffffff%22 stroke-width=%222.8%22 stroke-linecap=%22round%22/%3E%3C/svg%3E");
}

.tc-label {
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1.2;
  text-shadow: 0 2rpx 8rpx rgba(15, 23, 42, 0.35);
}

.tc-sub {
  max-width: 190rpx;
  overflow: hidden;
  color: rgba(255, 255, 255, 0.78);
  font-size: 21rpx;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tc-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96rpx;
  height: 96rpx;
  margin-top: 24rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 12rpx 32rpx rgba(15, 23, 42, 0.24);
  opacity: 0;
  transform: scale(0.76) rotate(-45deg);
  transition:
    opacity 200ms ease,
    transform 260ms cubic-bezier(0.34, 1.38, 0.64, 1);
  pointer-events: auto;
}

.tc-overlay--open .tc-close {
  opacity: 1;
  transform: scale(1) rotate(0deg);
}

.tc-close--pressed {
  opacity: 0.8;
}

.tc-close-icon {
  width: 34rpx;
  height: 34rpx;
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22%3E%3Cpath d=%22M6 6l12 12M18 6L6 18%22 stroke=%22%231f2937%22 stroke-width=%222.6%22 stroke-linecap=%22round%22/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
}
</style>
