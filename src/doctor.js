import fs from 'node:fs';
import path from 'node:path';
import { PKG_ROOT, run, dep } from './util.js';
import { launchBrowser } from './browser.js';

const nm = (first, ...p) => first.startsWith('@') ? dep(`${first}/${p[0]}`, ...p.slice(1)) : dep(first, ...p);

/**
 * Check everything deckforge uses and say how to fix what is missing.
 * Each check is { name, status: 'ok' | 'warn' | 'fail', detail, fix? }.
 * 'fail' means deckforge cannot build decks; 'warn' means an optional feature is off.
 */
export async function doctor({ root, config }) {
  const checks = [];
  const add = (name, status, detail, fix) => checks.push({ name, status, detail, fix });

  const major = Number(process.versions.node.split('.')[0]);
  if (major >= 18) add('Node.js', 'ok', `v${process.versions.node}`);
  else add('Node.js', 'fail', `v${process.versions.node} is too old`, 'Install Node.js 18 or newer from https://nodejs.org');

  const deps = [
    ['reveal.js', nm('reveal.js', 'dist', 'reveal.js')],
    ['mermaid', nm('mermaid', 'dist', 'mermaid.min.js')],
    ['chart.js', nm('chart.js', 'dist', 'chart.umd.js')],
    ['fonts', nm('@fontsource-variable', 'inter', 'files', 'inter-latin-wght-normal.woff2')]
  ];
  const missing = deps.filter(([, f]) => !fs.existsSync(f)).map(([n]) => n);
  if (!missing.length) add('Packages', 'ok', 'reveal.js, mermaid, chart.js and fonts are installed');
  else add('Packages', 'fail', `missing: ${missing.join(', ')}`, `Run \`npm install\` in ${PKG_ROOT}`);

  // Optional: Playwright powers `snap`, `check` screenshots and `pdf`.
  let hasPlaywright = true;
  try { await import('playwright'); } catch { hasPlaywright = false; }
  if (!hasPlaywright) {
    add('Browser (pdf, snap)', 'warn', 'Playwright is not installed, so `pdf` and `snap` are off',
      `Run \`npm install playwright\` in ${PKG_ROOT}, then \`npx playwright install chromium\``);
  } else {
    try {
      const browser = await Promise.race([
        launchBrowser(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timed out starting the browser')), 20000))
      ]);
      await browser.close();
      add('Browser (pdf, snap)', 'ok', process.env.DECKFORGE_CHROME ? `using ${process.env.DECKFORGE_CHROME}` : 'Playwright can start a browser');
    } catch (e) {
      add('Browser (pdf, snap)', 'warn', e.message.split('\n')[0],
        'Run `npx playwright install chromium`, or set DECKFORGE_CHROME to your Chrome executable');
    }
  }

  // Optional: PlantUML diagrams render through a jar (offline) or the public server.
  const jar = config.plantuml.jar;
  if (jar) {
    const java = run('java', ['-version']) !== null;
    if (!fs.existsSync(jar)) add('PlantUML', 'warn', `plantuml.jar not found at ${jar}`, 'Fix "plantuml.jar" in .deckforge/config.json');
    else if (!java) add('PlantUML', 'warn', 'Java is not installed, so the jar cannot run', 'Install a Java runtime (for example from https://adoptium.net)');
    else add('PlantUML', 'ok', `offline, using ${jar}`);
  } else {
    add('PlantUML', 'ok', `uses ${config.plantuml.server} (needs internet; only for PlantUML diagrams)`);
  }

  const git = run('git', ['--version']);
  if (git) add('git', 'ok', git.replace('git version ', 'v'));
  else add('git', 'warn', 'not found; decks will not show a revision', 'Install git from https://git-scm.com');

  const gh = run('gh', ['--version']);
  if (gh) add('GitHub CLI', 'ok', gh.split('\n')[0].replace('gh version ', 'v'));
  else add('GitHub CLI', 'warn', 'not found; `collect` will skip pull requests and issues', 'Optional. Install from https://cli.github.com');

  if (root) add('Project', 'ok', `${path.join(root, '.deckforge', 'config.json')}`);
  else add('Project', 'warn', 'no .deckforge/config.json here or above, so defaults are used', 'Optional. Run `deckforge init` in your project folder');

  return checks;
}
