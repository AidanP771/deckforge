// Next/previous (arrow keys, Page Up/Down, presentation clickers) step through a deck
// embedded in a slide before moving on. Skipped when no browser is available.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from '../src/build.js';
import { createServer } from '../src/server.js';
import { launchBrowser } from '../src/browser.js';
import { tempDeck, testConfig } from './helpers.js';

let browser = null;
try { browser = await launchBrowser(); } catch { /* no browser: skip */ }
const skip = browser ? false : 'no browser available (run `npx playwright install chromium`)';

test('a clicker steps through an embedded deck, then moves on', { skip, timeout: 120000 }, async () => {
  // Inner deck: 3 slides, the second with two click-by-click steps, the third a
  // Mermaid diagram (which needs the page laid out to render)
  const inner = tempDeck({ title: 'Inner', slides: [
    { layout: 'statement', headline: 'Inner one' },
    { layout: 'points', headline: 'Inner two', steps: true, points: ['a', 'b'] },
    { layout: 'diagram', headline: 'Inner three', mermaid: 'flowchart LR\n  A --> B', caption: 'c' }
  ] });
  await build(inner, testConfig(), null);

  const outer = tempDeck({ title: 'Outer', slides: [
    { layout: 'statement', headline: 'Before' },
    { layout: 'html', headline: 'Embedded', html: '<iframe src="media/inner/index.html?embed" style="width:100%;height:400px;border:0"></iframe>' },
    { layout: 'statement', headline: 'After' }
  ] });
  fs.cpSync(path.join(inner, 'build'), path.join(outer, 'media', 'inner'), { recursive: true });

  const srv = createServer({ deckDir: outer, config: testConfig(), root: null, port: 0, log: () => {} });
  const url = await srv.listen();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  try {
    await page.goto(url);
    await page.waitForFunction(() => window.__deckReady && document.querySelector('iframe').contentWindow.__deckReady === true, null, { timeout: 30000 });
    const where = () => page.evaluate(() => {
      const R = document.querySelector('iframe').contentWindow.Reveal;
      return `${Reveal.getIndices().h}:${R.getIndices().h}`;
    });
    const press = async key => { await page.keyboard.press(key); await page.waitForTimeout(150); return where(); };

    // Inner deck hides its own controls when embedded with ?embed
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('.reveal .controls')).display), 'none');

    const steps = [];
    for (let i = 0; i < 6; i++) steps.push(await press('PageDown'));
    // outer 0 → 1 (inner at 0), inner 1 (+2 steps), inner 2, then outer 2
    assert.deepEqual(steps, ['1:0', '1:1', '1:1', '1:1', '1:2', '2:2']);

    // Coming back lands on the embedded deck's end, then walks backwards through it
    assert.equal(await press('PageUp'), '1:2');
    assert.equal(await press('ArrowLeft'), '1:1');

    // An embed that loads while its slide is out of layout (display: none) waits to be
    // shown before drawing, instead of failing with "svg element not in render tree"
    const hidden = await page.evaluate(async () => {
      const f = document.createElement('iframe');
      f.src = 'media/inner/index.html?embed';
      f.style.cssText = 'display:none;position:fixed;inset:0;width:640px;height:360px';
      document.body.append(f);
      await new Promise(r => f.addEventListener('load', r));
      await new Promise(r => setTimeout(r, 1000));
      const readyWhileHidden = f.contentWindow.__deckReady === true;
      f.style.display = 'block';
      for (let i = 0; i < 100 && f.contentWindow.__deckReady !== true; i++) await new Promise(r => setTimeout(r, 100));
      const w = f.contentWindow;
      const out = { readyWhileHidden, errors: w.__deckErrors, svg: !!w.document.querySelector('.viz-mermaid svg') };
      f.remove();
      return out;
    });
    assert.equal(hidden.readyWhileHidden, false, 'waits while hidden');
    assert.deepEqual(hidden.errors, []);
    assert.ok(hidden.svg, 'Mermaid diagram rendered once shown');

    assert.deepEqual(errors, []);
  } finally {
    await page.close();
    await srv.close();
  }
});

test.after(async () => { if (browser) await browser.close(); });
