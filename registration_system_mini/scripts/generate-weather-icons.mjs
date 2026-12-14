// Build compact 64px PNG weather icons for the homepage date rail from Lucide icons.
// Requires registration_system_backend_fe_go's Playwright and lucide-react dev dependencies.
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../registration_system_backend_fe_go/node_modules/playwright/index.mjs';

const output = new URL('../src/static/weather-icons/', import.meta.url);
const source = new URL('../../registration_system_backend_fe_go/node_modules/lucide-react/dist/esm/icons/', import.meta.url);

const weatherIcons = [
  ['sunny', 'sun', '#f59e0b'],
  ['partly_cloudy', 'cloud-sun', '#f59e0b'],
  ['cloudy', 'cloud', '#64748b'],
  ['rain', 'cloud-drizzle', '#3b82f6'],
  ['heavy_rain', 'cloud-rain', '#2563eb'],
  ['storm', 'cloud-lightning', '#6366f1'],
  ['snow', 'cloud-snow', '#06b6d4'],
  ['fog', 'cloud-fog', '#94a3b8'],
  ['wind', 'wind', '#0ea5e9'],
];

const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  '/home/betalpha/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath });
try {
  const page = await browser.newPage({ viewport: { width: 64, height: 64 }, deviceScaleFactor: 1 });
  for (const [key, iconFile, color] of weatherIcons) {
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
} finally {
  await browser.close();
}

console.log(`Generated ${weatherIcons.length * 2} weather icons (64px PNG).`);
