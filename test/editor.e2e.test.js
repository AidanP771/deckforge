// End-to-end test of the visual editor in a real browser. Skipped when no
// browser is available (Playwright missing, or no Chromium downloaded), so
// `npm test` still runs anywhere; CI's browser job runs it for real.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from '../src/server.js';
import { launchBrowser } from '../src/browser.js';
import { readJSON } from '../src/util.js';
import { tempDeck, testConfig } from './helpers.js';

let browser = null;
try { browser = await launchBrowser(); } catch { /* no browser: skip */ }
const skip = browser ? false : 'no browser available (run `npx playwright install chromium`)';

const starter = {
  title: 'Editor test',
  slides: [
    { layout: 'title', title: 'Hello' },
    { layout: 'statement', headline: 'Original statement headline' },
    { layout: 'points', headline: 'A list of things worth saying', points: ['First'] }
  ]
};

// Poll until fn() is truthy (the editor saves half a second after typing stops).
async function until(fn, what, ms = 10000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    try { last = fn(); if (last) return last; } catch { /* file mid-write */ }
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error(`Timed out waiting for ${what}`);
}

test('visual editor: edit, add, move, duplicate, delete, JSON, settings and preview', { skip, timeout: 120000 }, async () => {
  const dir = tempDeck(starter);
  const file = path.join(dir, 'deck.json');
  const deck = () => readJSON(file);
  const srv = createServer({ deckDir: dir, config: testConfig(), root: null, editor: true, port: 0, log: () => {} });
  const url = await srv.listen();
  const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('dialog', d => d.accept());
  const items = page.locator('.slide-item');

  try {
    await page.goto(url);
    await until(async () => true, 'load');
    await items.first().waitFor();
    assert.equal(await items.count(), 3);

    // Editing a field saves to deck.json
    await items.nth(1).click();
    await page.getByLabel('Headline', { exact: true }).fill('Edited in the browser');
    await until(() => deck().slides[1].headline === 'Edited in the browser', 'headline save');
    await page.locator('#status', { hasText: 'Saved' }).waitFor();

    // The preview rebuilds and shows the edit
    const frame = page.frameLocator('#preview');
    await frame.locator('h2', { hasText: 'Edited in the browser' }).first().waitFor({ timeout: 15000 });

    // Adding a slide puts it after the selected one, with starter content
    await page.selectOption('#add-layout', 'chart');
    await page.click('#add');
    await until(() => deck().slides[2]?.layout === 'chart', 'chart slide added');
    assert.equal(deck().slides[2].chart.type, 'bar');
    assert.equal(await items.count(), 4);

    // Move it up, duplicate it, delete the duplicate
    await page.getByRole('button', { name: '↑ Up' }).click();
    await until(() => deck().slides[1].layout === 'chart', 'chart moved up');
    await page.getByRole('button', { name: 'Duplicate' }).click();
    await until(() => deck().slides.length === 5 && deck().slides[2].layout === 'chart', 'duplicate');
    await page.getByRole('button', { name: 'Delete' }).click();
    await until(() => deck().slides.length === 4, 'delete');

    // Items editor: a new point is saved as a plain string
    await items.nth(3).click();
    await page.getByRole('button', { name: '+ Add point' }).click();
    await page.locator('.item').nth(1).getByLabel('Point', { exact: true }).fill('Second');
    await until(() => JSON.stringify(deck().slides[3].points) === '["First","Second"]', 'new point');

    // Animation settings write reveal.js keys
    await page.locator('details.section > summary').click();
    await page.getByLabel('Reveal items one click at a time').selectOption({ label: 'On (fade up)' });
    await until(() => deck().slides[3].steps === true, 'steps on');

    // The JSON panel can replace a slide
    await page.fill('#json', JSON.stringify({ layout: 'statement', headline: 'Written in the JSON panel' }));
    await page.click('#json-apply');
    await until(() => deck().slides[3].headline === 'Written in the JSON panel' && !deck().slides[3].points, 'JSON apply');
    await page.fill('#json', '{ not json');
    await page.click('#json-apply');
    await page.locator('#json-error', { hasText: 'Not valid JSON' }).waitFor();

    // Checks: a TODO placeholder shows up as an error with a count
    await items.nth(0).click();
    await page.getByLabel('Title', { exact: true }).fill('TODO later');
    await until(() => deck().slides[0].title === 'TODO later', 'title save');
    await page.locator('#lint-count', { hasText: /\d/ }).waitFor();
    await page.locator('.slide-item .flag.error').first().waitFor();

    // Deck settings: theme
    await page.click('#deck-settings');
    await page.getByRole('combobox').filter({ has: page.locator('option', { hasText: 'drafting' }) }).first().selectOption({ label: 'drafting' });
    await until(() => deck().theme === 'drafting', 'theme save');

    // An edit made outside the editor is picked up
    const outside = { ...deck(), title: 'Changed outside' };
    fs.writeFileSync(file, JSON.stringify(outside, null, 2));
    await page.locator('#status', { hasText: 'Reloaded deck.json' }).waitFor({ timeout: 10000 });
    assert.equal(await page.getByLabel('Title', { exact: true }).inputValue(), 'Changed outside');

    assert.deepEqual(errors, []);
  } finally {
    await page.close();
    await srv.close();
  }
});

test.after(async () => { if (browser) await browser.close(); });
