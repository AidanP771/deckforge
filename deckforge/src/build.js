import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import plantumlEncoder from 'plantuml-encoder';
import { PKG_ROOT, readJSON, esc, run } from './util.js';
import { renderSlide } from './render.js';

const nm = (...p) => path.join(PKG_ROOT, 'node_modules', ...p);

function copyVendor(outDir) {
  const a = path.join(outDir, 'assets');
  fs.mkdirSync(path.join(a, 'fonts'), { recursive: true });
  const files = [
    [nm('reveal.js', 'dist', 'reset.css'), 'reset.css'],
    [nm('reveal.js', 'dist', 'reveal.css'), 'reveal.css'],
    [nm('reveal.js', 'dist', 'reveal.js'), 'reveal.js'],
    [nm('reveal.js', 'plugin', 'notes', 'notes.js'), 'notes.js'],
    [nm('mermaid', 'dist', 'mermaid.min.js'), 'mermaid.min.js'],
    [nm('chart.js', 'dist', 'chart.umd.js'), 'chart.umd.js'],
    [nm('@fontsource-variable', 'archivo', 'files', 'archivo-latin-wdth-normal.woff2'), 'fonts/archivo-latin-wdth-normal.woff2'],
    [path.join(PKG_ROOT, 'themes', 'drafting.css'), 'theme.css'],
    [path.join(PKG_ROOT, 'themes', 'runtime.js'), 'runtime.js']
  ];
  for (const [src, dest] of files) fs.copyFileSync(src, path.join(a, dest));
}

async function renderPlantUML(code, cfg) {
  const src = /@startuml/.test(code) ? code : `@startuml\n${code}\n@enduml`;
  const skin = `skinparam backgroundColor transparent\nskinparam defaultFontName Archivo\nskinparam shadowing false\nskinparam roundCorner 4\n`;
  const full = src.replace(/@startuml.*\n/, m => m + skin);
  if (cfg.jar && fs.existsSync(cfg.jar)) {
    return execFileSync('java', ['-jar', cfg.jar, '-tsvg', '-pipe'], { input: full, encoding: 'utf8' });
  }
  const url = `${cfg.server.replace(/\/$/, '')}/svg/${plantumlEncoder.encode(full)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`PlantUML server returned ${res.status}`);
  return res.text();
}

async function resolvePlantUML(html, cfg, warnings) {
  const re = /<div class="viz viz-plantuml" data-plantuml="([^"]*)"><\/div>/g;
  const jobs = [...html.matchAll(re)];
  for (const m of jobs) {
    const code = m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    let out;
    try {
      const svg = (await renderPlantUML(code, cfg)).replace(/<\?xml[^>]*>/, '');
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

  const slides = deck.slides || [];
  let body = slides.map((s, i) => renderSlide(s, deck, i, slides.length)).join('\n');
  const warnings = [];
  body = await resolvePlantUML(body, config.plantuml, warnings);

  const mode = deck.theme?.mode || config.theme.mode;
  const accent = deck.theme?.accent || config.theme.accent;
  const html = `<!doctype html>
<html lang="en" data-mode="${esc(mode)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(deck.title || 'Deck')}</title>
<link rel="stylesheet" href="assets/reset.css">
<link rel="stylesheet" href="assets/reveal.css">
<link rel="stylesheet" href="assets/theme.css">
<style>:root{--accent:${esc(accent)}}${deck.css || ''}</style>
</head>
<body>
<div class="reveal"><div class="slides">
${body}
</div></div>
<script src="assets/reveal.js"></script>
<script src="assets/notes.js"></script>
<script src="assets/mermaid.min.js"></script>
<script src="assets/chart.umd.js"></script>
<script src="assets/runtime.js"></script>
</body>
</html>`;

  const outDir = path.join(deckDir, 'build');
  fs.mkdirSync(outDir, { recursive: true });
  copyVendor(outDir);
  for (const extra of ['images', 'media']) {
    const p = path.join(deckDir, extra);
    if (fs.existsSync(p)) fs.cpSync(p, path.join(outDir, extra), { recursive: true });
  }
  const out = path.join(outDir, 'index.html');
  fs.writeFileSync(out, html);
  return { out, warnings, slides: slides.length };
}
