// Writes the DeckForge logo files from one source.
//   npm run logo
// Outputs:
//   docs/images/logo-mark.svg    the mark on its own (README, favicons)
//   editor/logo.svg              the same mark, served by the visual editor
//   docs/images/logo-light.png   mark + wordmark for light backgrounds
//   docs/images/logo-dark.png    mark + wordmark for dark backgrounds
// The wordmark is rendered to PNG with the theme's Space Grotesk font, so it looks
// the same everywhere without depending on the viewer's fonts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from '../src/browser.js';
import { dep } from '../src/util.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Three slides in a stack; the front one carries the forge spark.
export const MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="DeckForge">
  <defs>
    <linearGradient id="df-front" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#818cf8"/>
      <stop offset="1" stop-color="#e879f9"/>
    </linearGradient>
    <linearGradient id="df-back" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6366f1"/>
      <stop offset="1" stop-color="#a855f7"/>
    </linearGradient>
  </defs>
  <rect x="17" y="6" width="41" height="28" rx="6" fill="url(#df-back)" opacity=".35"/>
  <rect x="11.5" y="14" width="41" height="28" rx="6" fill="url(#df-back)" opacity=".6"/>
  <rect x="6" y="22" width="41" height="28" rx="6" fill="url(#df-front)"/>
  <path d="M26.5 27.5c.9 5.6 2.4 7.1 8 8-5.6.9-7.1 2.4-8 8-.9-5.6-2.4-7.1-8-8 5.6-.9 7.1-2.4 8-8z" fill="#fff"/>
  <circle cx="38" cy="29" r="1.6" fill="#fff" opacity=".85"/>
  <circle cx="15" cy="44" r="1.1" fill="#fff" opacity=".7"/>
</svg>
`;

for (const f of ['docs/images/logo-mark.svg', 'editor/logo.svg']) {
  fs.mkdirSync(path.join(ROOT, path.dirname(f)), { recursive: true });
  fs.writeFileSync(path.join(ROOT, f), MARK);
  console.log(f);
}

// Inlined as data: a page made with setContent may not load file:// fonts.
const font = 'data:font/woff2;base64,' + fs.readFileSync(dep('@fontsource-variable/space-grotesk', 'files', 'space-grotesk-latin-wght-normal.woff2')).toString('base64');
const browser = await launchBrowser();
try {
  for (const [name, ink] of [['logo-light.png', '#1a1d2e'], ['logo-dark.png', '#eef0ff']]) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 300 }, deviceScaleFactor: 2 });
    await page.setContent(`<!doctype html><style>
      @font-face { font-family: 'Space Grotesk'; src: url('${font}') format('woff2'); font-weight: 300 700; }
      body { margin: 0; background: transparent; }
      .logo { display: inline-flex; align-items: center; gap: 22px; padding: 16px 24px; }
      .logo svg { width: 120px; height: 120px; }
      .word { font: 700 96px/1 'Space Grotesk', sans-serif; letter-spacing: -0.035em; color: ${ink}; }
      .word b { font-weight: 700; background: linear-gradient(100deg, #818cf8 0%, #c084fc 55%, #e879f9 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
    </style><div class="logo">${MARK}<span class="word">Deck<b>Forge</b></span></div>`);
    await page.evaluate(async () => { await document.fonts.load("700 96px 'Space Grotesk'"); await document.fonts.ready; });
    if (!await page.evaluate(() => document.fonts.check("700 96px 'Space Grotesk'"))) throw new Error('Space Grotesk did not load');
    const box = await page.locator('.logo').boundingBox();
    await page.screenshot({ path: path.join(ROOT, 'docs', 'images', name), omitBackground: true, clip: box });
    await page.close();
    console.log(`docs/images/${name}`);
  }
} finally {
  await browser.close();
}
