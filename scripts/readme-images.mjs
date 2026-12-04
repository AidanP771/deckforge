// Regenerates the README images in docs/images/ from examples/gallery.
//   npm run readme-images
// Needs Playwright's browser (npx playwright install chromium) or DECKFORGE_CHROME.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from '../src/build.js';
import { loadConfig } from '../src/config.js';
import { createServer } from '../src/server.js';
import { launchBrowser } from '../src/browser.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GALLERY = path.join(ROOT, 'examples', 'gallery');
const OUT = path.join(ROOT, 'docs', 'images');
fs.mkdirSync(OUT, { recursive: true });
const config = loadConfig(null);

// Build the gallery deck once per theme, each in its own temporary folder.
async function buildTheme(theme) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `deckforge-readme-${theme}-`));
  const deck = JSON.parse(fs.readFileSync(path.join(GALLERY, 'deck.json'), 'utf8'));
  deck.theme = theme;
  deck.meta = { rev: 'v0.2.0', date: '2026-12-04' };
  fs.writeFileSync(path.join(dir, 'deck.json'), JSON.stringify(deck));
  await build(dir, config, null);
  return path.join(dir, 'build', 'index.html');
}

const browser = await launchBrowser();

// Screenshot slides of a built deck. `snap` shows final states with no motion.
async function shoot(html, { snap = true, scale = 2 } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: scale });
  await page.goto(pathToFileURL(html).href + (snap ? '?snap' : ''));
  await page.waitForFunction(() => window.__deckReady === true, null, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  // Presenter chrome (arrows, progress bar, slide number) is noise in a still image.
  await page.addStyleTag({ content: '.reveal .controls, .reveal .progress, .reveal .slide-number { display: none !important; }' });
  const go = async (h, f) => {
    await page.evaluate(([h, f]) => Reveal.slide(h, 0, f), [h, f]);
    await page.waitForTimeout(snap ? 250 : 1400);
    return page.screenshot();
  };
  return { go, close: () => page.close() };
}

// Lay images out on a transparent page and screenshot it, so the README gets
// rounded, shadowed slides that sit well on both light and dark GitHub themes.
async function compose(file, { columns, width, items, scale = 1 }) {
  const page = await browser.newPage({ viewport: { width, height: 400 }, deviceScaleFactor: scale });
  const cells = items.map(({ png, label }) => `
    <figure><img src="data:image/png;base64,${png.toString('base64')}">${label ? `<figcaption>${label}</figcaption>` : ''}</figure>`).join('');
  await page.setContent(`<!doctype html><style>
    body { margin: 0; padding: 28px; background: transparent; font: 600 22px/1.2 -apple-system, "Segoe UI", system-ui, sans-serif; }
    .grid { display: grid; grid-template-columns: repeat(${columns}, 1fr); gap: 28px; }
    figure { margin: 0; }
    img { display: block; width: 100%; border-radius: 14px; box-shadow: 0 10px 30px rgba(15, 17, 40, .35), 0 0 0 1px rgba(127, 127, 160, .25); }
    figcaption { margin-top: 12px; text-align: center; color: #8b8fb5; letter-spacing: .02em; }
  </style><div class="grid">${cells}</div>`);
  await page.waitForFunction(() => [...document.images].every(i => i.complete));
  const box = await page.evaluate(() => { const r = document.querySelector('.grid').getBoundingClientRect(); return { width: r.width + 56, height: r.height + 56 }; });
  await page.setViewportSize({ width: Math.ceil(box.width), height: Math.ceil(box.height) });
  await page.screenshot({ path: path.join(OUT, file), omitBackground: true });
  await page.close();
  console.log(`docs/images/${file}`);
}

try {
  const aurora = await buildTheme('aurora');
  const drafting = await buildTheme('drafting');

  // Slide order in examples/gallery: 0 title, 1 metrics, 2 chart, 3 diagram, 4 cards,
  // 5 board, 6 timeline, 7 split, 8 statement
  const a = await shoot(aurora);
  const slides = [];
  for (let i = 0; i < 9; i++) slides.push(await a.go(i));
  await a.close();

  await compose('hero.png', { columns: 1, width: 1336, items: [{ png: slides[0] }] });
  await compose('gallery.png', {
    columns: 3, width: 1600,
    items: [1, 2, 3, 4, 5, 7].map(i => ({ png: slides[i] }))
  });

  const d = await shoot(drafting);
  const draftingDiagram = await d.go(3);
  const draftingMetrics = await d.go(1);
  await d.close();
  await compose('themes.png', {
    columns: 2, width: 1600,
    items: [
      { png: slides[3], label: 'aurora' }, { png: draftingDiagram, label: 'drafting' },
      { png: slides[1], label: 'aurora' }, { png: draftingMetrics, label: 'drafting' }
    ]
  });

  // The cards slide building one click at a time ("steps": "pop").
  const m = await shoot(aurora, { snap: false });
  const frames = [];
  for (let f = 0; f <= 2; f++) frames.push(await m.go(4, f));
  await m.close();
  await compose('steps.png', {
    columns: 3, width: 1600,
    items: frames.map((png, i) => ({ png, label: `Click ${i + 1}` }))
  });

  // The visual editor, on the gallery deck, in dark mode. Nothing is edited, so
  // the deck file is never written.
  const cwd = process.cwd();
  process.chdir(ROOT);
  const srv = createServer({ deckDir: GALLERY, config, root: null, editor: true, port: 0, log: () => {} });
  const url = await srv.listen();
  process.chdir(cwd);
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1, colorScheme: 'dark' });
  await page.goto(url);
  await page.waitForSelector('.slide-item');
  await page.click('.slide-item >> nth=1');
  await page.waitForFunction(() => document.getElementById('preview').contentWindow.__deckReady === true, null, { timeout: 30000 });
  await page.waitForTimeout(800);
  const editor = await page.screenshot();
  await page.close();
  await srv.close();
  await compose('editor.png', { columns: 1, width: 1656, items: [{ png: editor }] });
} finally {
  await browser.close();
}
