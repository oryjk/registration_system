<script setup lang="ts">
import { ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import { createWebViewCode } from "@/api/auth";
import { getAccessToken } from "@/utils/authStorage";
import { resolveLongquanUrl } from "./longquanUrl";
import { useAccentTheme } from "@/stores/theme";

const { themePageStyle } = useAccentTheme();
const gameUrl = import.meta.env.DEV ? "http://172.16.60.233:8787/" : "https://match.oryjk.cn/gta-lq/";
const failed = ref(false);
const targetUrl = ref("");
const loading = ref(true);

async function enterGame() {
  failed.value = false;
  loading.value = true;
  targetUrl.value = "";
  targetUrl.value = await resolveLongquanUrl(gameUrl, !!getAccessToken(), createWebViewCode);
  loading.value = false;
}

onLoad(() => {
  // #ifdef MP-WEIXIN
  void enterGame();
  // #endif
});
</script>

<template>
  <page-meta :page-style="themePageStyle" />
  <view class="app-theme-scope" :style="themePageStyle">
    <!-- #ifdef MP-WEIXIN -->
    <view v-if="loading" class="retry"><text>正在进入龙泉在线…</text></view>
    <view v-else-if="failed" class="retry">
      <text>龙泉在线加载失败，请检查网络连接</text>
      <button @tap="enterGame">重新加载</button>
    </view>
    <web-view v-else-if="targetUrl" :src="targetUrl" @error="failed = true" />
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
