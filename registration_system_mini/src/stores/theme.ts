import { computed, ref } from "vue";
import {
  ACCENT_THEMES,
  DEFAULT_ACCENT_THEME,
  MP_EMERALD_ACCENT_PALETTE,
  buildAccentThemePageStyle,
  buildMpEmeraldThemePageStyle,
  type AccentThemeId,
  type AccentThemePalette,
} from "@/config/themePalettes";
// #ifndef MP-WEIXIN
import { getStoredAccentTheme, setStoredAccentTheme } from "@/utils/themeStorage";
// #endif

// 微信小程序全站固定为鲜活草坪绿 (#16b954) 体系；H5 保留设备主题偏好。
const accentTheme = ref<AccentThemeId>(DEFAULT_ACCENT_THEME);
// #ifndef MP-WEIXIN
accentTheme.value = getStoredAccentTheme();
// #endif

const palette = computed<AccentThemePalette>(() => {
  let active = MP_EMERALD_ACCENT_PALETTE;
  // #ifndef MP-WEIXIN
  active = ACCENT_THEMES[accentTheme.value];
  // #endif
  return active;
});

/** 注入每页 page-meta page-style 的变量覆盖串；微信端全站输出绿茵主题，H5 按偏好输出。 */
const themePageStyle = computed(() => {
  let style = buildMpEmeraldThemePageStyle();
  // #ifndef MP-WEIXIN
  style = buildAccentThemePageStyle(accentTheme.value);
  // #endif
  return style;
});

/** 原生组件（如 switch 的 color 属性）只接受 hex，不接受 CSS 变量。 */
const accentHex = computed(() => palette.value.accent);

// #ifndef MP-WEIXIN
function changeAccentTheme(theme: AccentThemeId) {
  accentTheme.value = theme;
  setStoredAccentTheme(theme);
}
// #endif

export function useAccentTheme() {
  return {
    accentTheme,
    palette,
    themePageStyle,
    accentHex,
    // #ifndef MP-WEIXIN
    setAccentTheme: changeAccentTheme,
    // #endif
  };
}
