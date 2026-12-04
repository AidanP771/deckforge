import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import plantumlEncoder from 'plantuml-encoder';
import { PKG_ROOT, readJSON, esc, run, dep } from './util.js';
import { renderDeck, flatten } from './render.js';

// The first part is the package name (two parts for a scoped package).
const nm = (first, ...p) => first.startsWith('@') ? dep(`${first}/${p[0]}`, ...p.slice(1)) : dep(first, ...p);
const themeFile = f => path.join(PKG_ROOT, 'themes', f);

// Each theme is themes/<name>.css (looks) plus an optional themes/<name>.js (ambient
// effects). themes/base.css holds the structure every theme shares. "reveal" is the
// theme's starting point for Reveal.initialize; config and deck settings override it.
const PLANTUML_BASE = 'skinparam backgroundColor transparent\nskinparam shadowing false\nskinparam roundCorner 8\n';
export const THEMES = {
  aurora: {
    mode: 'dark',
    highlightCss: 'monokai.css',
    reveal: { transition: 'slide', backgroundTransition: 'fade', slideNumber: 'c/t' },
    plantuml: PLANTUML_BASE + [
      'skinparam defaultFontName Inter', 'skinparam defaultFontColor #e7e9ff', 'skinparam defaultFontSize 16',
      'skinparam ArrowColor #a5b4fc', 'skinparam ActorBorderColor #a5b4fc', 'skinparam ActorBackgroundColor #14162b',
      'skinparam UsecaseBackgroundColor #1b1e3d', 'skinparam UsecaseBorderColor #6366f1',
      'skinparam RectangleBorderColor #a5b4fc', 'skinparam RectangleFontColor #e7e9ff',
      'skinparam ClassBackgroundColor #1b1e3d', 'skinparam ClassBorderColor #6366f1',
      'skinparam NoteBackgroundColor #1b1e3d', 'skinparam NoteBorderColor #f0abfc'
    ].join('\n') + '\n'
  },
  drafting: {
    mode: 'light',
    accent: '#F2A900',
    highlightCss: null,
    reveal: { transition: 'fade', backgroundTransition: 'none', slideNumber: false },
    plantuml: PLANTUML_BASE + 'skinparam defaultFontName Archivo\n'
  }
};

export function resolveTheme(deck, config) {
  const d = typeof deck.theme === 'string' ? { name: deck.theme } : (deck.theme || {});
  const name = d.name || config.theme.name || 'aurora';
  const t = THEMES[name];
  if (!t) throw new Error(`Unknown theme "${name}". Known: ${Object.keys(THEMES).join(', ')}`);
  return {
    name, ...t,
    mode: d.mode || config.theme.mode || t.mode,
    accent: d.accent || config.theme.accent || t.accent || null,
    reveal: { ...t.reveal, ...config.reveal, ...deck.reveal }
  };
}

const FONTS = [
  ['archivo', 'archivo-latin-wdth-normal.woff2'],
  ['inter', 'inter-latin-wght-normal.woff2'],
  ['space-grotesk', 'space-grotesk-latin-wght-normal.woff2'],
  ['jetbrains-mono', 'jetbrains-mono-latin-wght-normal.woff2']
];

function copyVendor(outDir, theme) {
  const a = path.join(outDir, 'assets');
  fs.mkdirSync(path.join(a, 'fonts'), { recursive: true });
  const files = [
    [nm('reveal.js', 'dist', 'reset.css'), 'reset.css'],
    [nm('reveal.js', 'dist', 'reveal.css'), 'reveal.css'],
    [nm('reveal.js', 'dist', 'reveal.js'), 'reveal.js'],
    [nm('reveal.js', 'plugin', 'notes', 'notes.js'), 'notes.js'],
    [nm('reveal.js', 'plugin', 'highlight', 'highlight.js'), 'highlight.js'],
    [nm('reveal.js', 'plugin', 'zoom', 'zoom.js'), 'zoom.js'],
    [nm('reveal.js', 'plugin', 'search', 'search.js'), 'search.js'],
    [nm('mermaid', 'dist', 'mermaid.min.js'), 'mermaid.min.js'],
    [nm('chart.js', 'dist', 'chart.umd.js'), 'chart.umd.js'],
    ...FONTS.map(([pkg, f]) => [nm('@fontsource-variable', pkg, 'files', f), `fonts/${f}`]),
    [themeFile('base.css'), 'base.css'],
    [themeFile(`${theme.name}.css`), 'theme.css'],
    [themeFile('runtime.js'), 'runtime.js']
  ];
  if (theme.highlightCss) files.push([nm('reveal.js', 'plugin', 'highlight', theme.highlightCss), 'highlight.css']);
  if (fs.existsSync(themeFile(`${theme.name}.js`))) files.push([themeFile(`${theme.name}.js`), 'theme.js']);
  for (const [src, dest] of files) fs.copyFileSync(src, path.join(a, dest));
}

async function renderPlantUML(code, cfg, skin) {
  const src = /@startuml/.test(code) ? code : `@startuml\n${code}\n@enduml`;
  const full = src.replace(/@startuml.*\n/, m => m + skin);
  if (cfg.jar && fs.existsSync(cfg.jar)) {
    return execFileSync('java', ['-jar', cfg.jar, '-tsvg', '-pipe'], { input: full, encoding: 'utf8' });
  }
  const url = `${cfg.server.replace(/\/$/, '')}/svg/${plantumlEncoder.encode(full)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`PlantUML server returned ${res.status}`);
  return res.text();
}

async function resolvePlantUML(html, cfg, skin, warnings) {
  const re = /<div class="viz viz-plantuml" data-plantuml="([^"]*)"><\/div>/g;
  const jobs = [...html.matchAll(re)];
  for (const m of jobs) {
    const code = m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    let out;
    try {
      const svg = (await renderPlantUML(code, cfg, skin)).replace(/<\?xml[^>]*>/, '');
      out = `<div class="viz viz-plantuml">${svg}</div>`;
    } catch (e) {
      warnings.push(`PlantUML: ${e.message}. Set plantuml.jar in .deckforge/config.json to render offline.`);
      out = `<div class="viz"><pre class="viz-error">PlantUML could not render: ${esc(e.message)}</pre></div>`;
    }
    html = html.replace(m[0], () => out);
  }
  return html;
}

/**
 * Build a deck folder (containing deck.json) into deckDir/build/index.html.
 * Fully offline: all JS, CSS and fonts are copied next to the HTML.
 */
export async function build(deckDir, config, root) {
  const deck = readJSON(path.join(deckDir, 'deck.json'));
  deck.meta ||= {};
  deck.meta.rev ||= root ? run('git', ['rev-parse', '--short', 'HEAD'], { cwd: root }) : null;
  deck.meta.date ||= new Date().toISOString().slice(0, 10);
  deck.project ||= config.project;
  deck.team ||= config.team;

  const theme = resolveTheme(deck, config);
  const slides = flatten(deck.slides);
  let body = renderDeck(deck);
  const warnings = [];
  body = await resolvePlantUML(body, config.plantuml, theme.plantuml, warnings);

  // JSON inside <script>: escape "<" so a string can never close the tag.
  const runtimeConfig = JSON.stringify({ theme: theme.name, reveal: theme.reveal }).replace(/</g, '\\u003c');
  const hasThemeJs = fs.existsSync(themeFile(`${theme.name}.js`));
  const html = `<!doctype html>
<html lang="en" class="theme-${esc(theme.name)}" data-mode="${esc(theme.mode)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(deck.title || 'Deck')}</title>
<link rel="stylesheet" href="assets/reset.css">
<link rel="stylesheet" href="assets/reveal.css">
${theme.highlightCss ? '<link rel="stylesheet" href="assets/highlight.css">\n' : ''}<link rel="stylesheet" href="assets/base.css">
<link rel="stylesheet" href="assets/theme.css">
<style>${theme.accent ? `:root{--accent:${esc(theme.accent)}}` : ''}${deck.css || ''}</style>
</head>
<body>
<div class="reveal"><div class="slides">
${body}
</div></div>
<script>window.__deck = ${runtimeConfig};</script>
<script src="assets/reveal.js"></script>
<script src="assets/notes.js"></script>
<script src="assets/highlight.js"></script>
<script src="assets/zoom.js"></script>
<script src="assets/search.js"></script>
<script src="assets/mermaid.min.js"></script>
<script src="assets/chart.umd.js"></script>
${hasThemeJs ? '<script src="assets/theme.js"></script>\n' : ''}<script src="assets/runtime.js"></script>
</body>
</html>`;

  const outDir = path.join(deckDir, 'build');
  fs.mkdirSync(outDir, { recursive: true });
  copyVendor(outDir, theme);
  for (const extra of ['images', 'media']) {
    const p = path.join(deckDir, extra);
    if (fs.existsSync(p)) fs.cpSync(p, path.join(outDir, extra), { recursive: true });
  }
  const out = path.join(outDir, 'index.html');
  fs.writeFileSync(out, html);
  return { out, warnings, slides: slides.length };
}
