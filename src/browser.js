/**
 * Start a headless browser for snap and pdf. Playwright is an optional
 * dependency, so it is loaded only when one of those commands runs.
 * Order: DECKFORGE_CHROME if set, then Playwright's own Chromium, then an
 * installed Google Chrome.
 */
export async function launchBrowser() {
  let chromium;
  try { ({ chromium } = await import('playwright')); }
  catch {
    throw new Error('Playwright is not installed. Run `npm install playwright` in the deckforge folder, then `npx playwright install chromium`.');
  }
  const exe = process.env.DECKFORGE_CHROME;
  if (exe) return chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--allow-file-access-from-files'] });
  try { return await chromium.launch(); }
  catch {
    return chromium.launch({ channel: 'chrome' }).catch(() => {
      throw new Error('No browser found. Run `npx playwright install chromium`, or set DECKFORGE_CHROME to the path of a Chrome executable.');
    });
  }
}
