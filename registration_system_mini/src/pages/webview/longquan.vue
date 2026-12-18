<script setup lang="ts">
import { ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import { createWebViewCode } from "@/api/auth";
import { getAccessToken } from "@/utils/authStorage";
import { buildLongquanUrl, resolveLongquanUrl } from "./longquanUrl";
import { preloadMiniReviewStatus, useMiniReviewStatus } from "@/stores/miniReview";
import { useAccentTheme } from "@/stores/theme";

const { themePageStyle } = useAccentTheme();
const { reviewStatusReady, shouldHideCreationEntrances } = useMiniReviewStatus();
const gameUrl = import.meta.env.DEV ? "http://172.16.60.233:8787/" : "https://match.oryjk.cn/gta-lq/";
const failed = ref(false);
const targetUrl = ref("");

async function enterGame() {
  if (!reviewStatusReady.value) await preloadMiniReviewStatus();
  if (shouldHideCreationEntrances.value) return;
  failed.value = false;
  targetUrl.value = "";
  targetUrl.value = await resolveLongquanUrl(gameUrl, !!getAccessToken(), createWebViewCode);
}

onLoad((query) => {
  // #ifdef MP-WEIXIN
  const rawTicket = typeof query?.ticket === "string" ? query.ticket : "";
  if (reviewStatusReady.value) {
    if (shouldHideCreationEntrances.value) return;
    if (rawTicket) {
      let ticket = rawTicket;
      try {
        ticket = decodeURIComponent(rawTicket);
      } catch {
        // keep raw ticket
      }
      targetUrl.value = buildLongquanUrl(gameUrl, ticket);
      return;
    }
    if (query?.guest === "1") {
      targetUrl.value = buildLongquanUrl(gameUrl);
      return;
    }
  }
  void enterGame();
  // #endif
});
</script>

<template>
  <page-meta :page-style="themePageStyle" />
  <view class="app-theme-scope" :style="themePageStyle">
    <!-- #ifdef MP-WEIXIN -->
    <view v-if="failed" class="retry">
      <text>龙泉在线加载失败，请检查网络连接</text>
      <button @tap="enterGame">重新加载</button>
    </view>
    <web-view v-if="targetUrl && !failed" :src="targetUrl" @error="failed = true" />
    <!-- #endif -->
  </view>
</template>

<style scoped>
.retry {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--ui-space-10);
  gap: var(--ui-space-6);
  color: var(--ui-color-text);
  font-size: var(--ui-text-subtitle);
}
.retry button { color: var(--ui-color-accent-deep); font-size: var(--ui-text-subtitle); }
</style>
