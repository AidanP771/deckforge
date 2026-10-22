import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeJSON } from './util.js';

/**
 * Screenshot every slide and run layout checks in a real browser.
 * Writes build/snaps/NN.png and build/snaps/report.json for the critic agent.
 */
export async function snap(deckDir) {
  let chromium;
  try { ({ chromium } = await import('playwright')); }
  catch {
    throw new Error('Playwright is not installed. Run: npm i -g playwright && npx playwright install chromium');
  }
  const html = path.join(deckDir, 'build', 'index.html');
  if (!fs.existsSync(html)) throw new Error('No build found. Run `deckforge build` first.');
  const outDir = path.join(deckDir, 'build', 'snaps');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  // Use an existing Chrome if given, else Playwright's bundled browser, else installed Chrome.
  const exe = process.env.DECKFORGE_CHROME;
  let browser;
  try {
    browser = await chromium.launch(exe ? { executablePath: exe, args: ['--no-sandbox', '--allow-file-access-from-files'] } : {});
  } catch (e) {
    if (exe) throw e;
    browser = await chromium.launch({ channel: 'chrome' }).catch(() => { throw new Error('No browser found. Run `npx playwright install chromium` or set DECKFORGE_CHROME to a Chrome executable.'); });
  }
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const consoleErrors = [];
  page.on('pageerror', e => consoleErrors.push(String(e)));
  // ?snap tells the runtime to show every slide's final state: no transitions,
  // all fragments visible, charts and counters finished.
  await page.goto(`${pathToFileURL(html).href}?snap`);
  await page.waitForFunction(() => window.__deckReady === true, null, { timeout: 30000 });

  // Leaf slides in reading order: slides inside vertical stacks and uncounted
  // backup slides too (Reveal.getSlides() leaves the backups out).
  const leaves = () => [...document.querySelectorAll('.reveal .slides section:not(.stack)')];
  const total = await page.evaluate(`(${leaves})().length`);
  const slides = [];
  for (let i = 0; i < total; i++) {
    await page.evaluate(`(() => { const { h, v } = Reveal.getIndices((${leaves})()[${i}]); Reveal.slide(h, v); })()`);
    await page.waitForTimeout(150);
    const file = path.join(outDir, `${String(i + 1).padStart(2, '0')}.png`);
    await page.screenshot({ path: file });
    const checks = await page.evaluate(() => {
      const sec = Reveal.getCurrentSlide();
      const box = sec.getBoundingClientRect();
      const problems = [];
      const sheet = sec.querySelector('.sheet');
      if (sheet && sheet.scrollHeight > sheet.clientHeight + 2) problems.push(`Content overflows the sheet by ${sheet.scrollHeight - sheet.clientHeight}px.`);
      const body = sec.querySelector('.slide-body');
      if (body && body.scrollHeight > body.clientHeight + 2) problems.push(`Slide body overflows by ${body.scrollHeight - body.clientHeight}px.`);
      for (const el of sec.querySelectorAll('.sheet *')) {
        const r = el.getBoundingClientRect();
        if (r.width && (r.right > box.right + 1 || r.bottom > box.bottom + 1)) {
          problems.push(`<${el.tagName.toLowerCase()} class="${el.className.baseVal ?? el.className}"> extends past the slide edge.`);
          break;
        }
      }
      for (const svg of sec.querySelectorAll('.viz svg')) {
        const r = svg.getBoundingClientRect();
        const text = svg.querySelector('text');
        const scale = r.width / (svg.viewBox?.baseVal?.width || r.width);
        if (text && scale < 0.55) problems.push(`Diagram scaled to ${Math.round(scale * 100)}%; its text is probably too small. Simplify or split it.`);
      }
      return { problems, words: (sec.querySelector('.sheet')?.innerText || '').split(/\s+/).filter(Boolean).length };
    });
    slides.push({ slide: i + 1, screenshot: file, ...checks });
  }
  const errors = await page.evaluate(() => window.__deckErrors || []);
  await browser.close();
  const report = { slides, renderErrors: errors, consoleErrors };
  writeJSON(path.join(outDir, 'report.json'), report);
  return { outDir, report };
}
