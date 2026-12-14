// Build compact 64px PNG weather icons for homepage & create-match date cards.
// Uses custom 3-tier rain icons (light/moderate/heavy) for instant legibility at 24-28rpx,
// plus Lucide originals for clear/cloudy/snow/fog/wind.
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../registration_system_backend_fe_go/node_modules/playwright/index.mjs';

const output = new URL('../src/static/weather-icons/', import.meta.url);
const source = new URL('../../registration_system_backend_fe_go/node_modules/lucide-react/dist/esm/icons/', import.meta.url);

const lucideIcons = [
  ['sunny', 'sun', '#f59e0b'],
  ['partly_cloudy', 'cloud-sun', '#f59e0b'],
  ['cloudy', 'cloud', '#64748b'],
  ['snow', 'cloud-snow', '#06b6d4'],
  ['fog', 'cloud-fog', '#94a3b8'],
  ['wind', 'wind', '#0ea5e9'],
];

const CLOUD_PATH = 'M6.5 13.5h11.2a3.3 3.3 0 0 0 .5-6.56A5.2 5.2 0 0 0 7.7 6.2 3.6 3.6 0 0 0 6.5 13.5Z';

function buildCustomSvg(key, active) {
  if (key === 'rain') {
    // 小雨：轻盈空心云 + 2 颗稀疏小水滴（浅天蓝，一眼轻柔）
    const cloudStroke = active ? '#ffffff' : '#64748b';
    const cloudFill = active ? 'none' : '#f0f9ff';
    const dropColor = active ? '#ffffff' : '#38bdf8';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none">
      <path d="${CLOUD_PATH}" fill="${cloudFill}" stroke="${cloudStroke}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="9.2" y1="16.8" x2="8.4" y2="19.0" stroke="${dropColor}" stroke-width="2.1" stroke-linecap="round"/>
      <line x1="15.2" y1="17.8" x2="14.4" y2="20.0" stroke="${dropColor}" stroke-width="2.1" stroke-linecap="round"/>
    </svg>`;
  }

  if (key === 'moderate_rain') {
    // 中雨：淡蓝填充云 + 3 条明显中等斜雨线（亮中蓝）
    const cloudStroke = active ? '#ffffff' : '#475569';
    const cloudFill = active ? 'rgba(255,255,255,0.22)' : '#dbeafe';
    const rainColor = active ? '#ffffff' : '#2563eb';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none">
      <path d="${CLOUD_PATH}" fill="${cloudFill}" stroke="${cloudStroke}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="7.8" y1="16.2" x2="6.3" y2="20.4" stroke="${rainColor}" stroke-width="2.1" stroke-linecap="round"/>
      <line x1="12.5" y1="16.2" x2="11.0" y2="20.4" stroke="${rainColor}" stroke-width="2.1" stroke-linecap="round"/>
      <line x1="17.2" y1="16.2" x2="15.7" y2="20.4" stroke="${rainColor}" stroke-width="2.1" stroke-linecap="round"/>
    </svg>`;
  }

  if (key === 'heavy_rain') {
    // 大雨/暴雨：厚重实心深云 + 4 条加粗密集长斜雨线（深蓝高权重，一眼警示）
    const cloudFill = active ? '#ffffff' : '#334155';
    const rainColor = active ? '#ffffff' : '#1d4ed8';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none">
      <path d="${CLOUD_PATH}" fill="${cloudFill}" stroke="${cloudFill}" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="6.6" y1="16.0" x2="4.6" y2="21.4" stroke="${rainColor}" stroke-width="2.35" stroke-linecap="round"/>
      <line x1="10.6" y1="16.0" x2="8.6" y2="21.4" stroke="${rainColor}" stroke-width="2.35" stroke-linecap="round"/>
      <line x1="14.6" y1="16.0" x2="12.6" y2="21.4" stroke="${rainColor}" stroke-width="2.35" stroke-linecap="round"/>
      <line x1="18.6" y1="16.0" x2="16.6" y2="21.4" stroke="${rainColor}" stroke-width="2.35" stroke-linecap="round"/>
    </svg>`;
  }

  if (key === 'storm') {
    // 雷阵雨：深实心云 + 醒目金黄闪电 + 两侧雨滴
    const cloudFill = active ? '#ffffff' : '#4338ca';
    const boltFill = active ? '#fef08a' : '#f59e0b';
    const dropColor = active ? '#ffffff' : '#6366f1';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none">
      <path d="${CLOUD_PATH}" fill="${cloudFill}" stroke="${cloudFill}" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="13.2,14.2 9.4,19.2 12.2,19.2 10.8,22.8 15.6,17.4 12.7,17.4" fill="${boltFill}"/>
      <line x1="6.8" y1="16.4" x2="5.7" y2="19.6" stroke="${dropColor}" stroke-width="2" stroke-linecap="round"/>
      <line x1="18.2" y1="16.4" x2="17.1" y2="19.6" stroke="${dropColor}" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  }

  return '';
}

const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  '/home/betalpha/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath });
try {
  const page = await browser.newPage({ viewport: { width: 64, height: 64 }, deviceScaleFactor: 1 });

  for (const [key, iconFile, color] of lucideIcons) {
    const { __iconNode } = await import(new URL(`${iconFile}.js`, source));
    const shapes = __iconNode
      .map(([tag, attributes]) => {
        const attrs = Object.entries(attributes)
          .filter(([k]) => k !== 'key')
          .map(([k, v]) => `${k}="${v}"`)
          .join(' ');
        return `<${tag} ${attrs}/>`;
      })
      .join('');

    for (const [suffix, stroke] of [['', color], ['-active', '#ffffff']]) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shapes}</svg>`;
      await page.setContent(`<style>html,body{margin:0;width:64px;height:64px;overflow:hidden}svg{display:block}</style>${svg}`);
      await page.screenshot({
        path: fileURLToPath(new URL(`${key}${suffix}.png`, output)),
        omitBackground: true,
      });
    }
  }

  for (const key of ['rain', 'moderate_rain', 'heavy_rain', 'storm']) {
    for (const [suffix, active] of [['', false], ['-active', true]]) {
      const svg = buildCustomSvg(key, active);
      await page.setContent(`<style>html,body{margin:0;width:64px;height:64px;overflow:hidden}svg{display:block}</style>${svg}`);
      await page.screenshot({
        path: fileURLToPath(new URL(`${key}${suffix}.png`, output)),
        omitBackground: true,
      });
    }
  }
} finally {
  await browser.close();
}

console.log(`Generated ${(lucideIcons.length + 4) * 2} weather icons (64px PNG).`);
