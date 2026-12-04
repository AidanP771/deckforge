import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser } from './browser.js';

/**
 * Export a built deck to PDF through reveal.js's print layout (?print-pdf).
 * One page per slide with every step shown, or one page per step with `steps`.
 * Returns the path of the written PDF.
 */
export async function pdf(deckDir, { out, steps = false } = {}) {
  const html = path.join(deckDir, 'build', 'index.html');
  if (!fs.existsSync(html)) throw new Error('No build found. Run `deckforge build` first.');
  out = path.resolve(out || path.join(deckDir, `${path.basename(deckDir)}.pdf`));

  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(`${pathToFileURL(html).href}?print-pdf${steps ? '&steps' : ''}`);
    await page.waitForFunction(() => window.__deckReady === true, null, { timeout: 60000 });
    // reveal.js lays the pages out after "ready"; give it and the fonts a moment.
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    // reveal.js writes an @page rule sized to the slides, so let it set the page size.
    await page.pdf({ path: out, printBackground: true, preferCSSPageSize: true });
  } finally {
    await browser.close();
  }
  return out;
}
