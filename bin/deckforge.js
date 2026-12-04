#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { PKG_ROOT, writeJSON, readJSON, openBrowser } from '../src/util.js';
import { DEFAULT_CONFIG, findRoot, loadConfig } from '../src/config.js';
import { collect, mark } from '../src/collect.js';
import { build, THEMES } from '../src/build.js';
import { lint } from '../src/lint.js';
import { snap } from '../src/snap.js';
import { pdf } from '../src/pdf.js';
import { doctor } from '../src/doctor.js';
import { createServer } from '../src/server.js';

// Flags that never take a value, so `--watch my-deck` keeps my-deck as the deck name.
const BOOLEAN = new Set(['watch', 'open', 'no-open', 'steps', 'force', 'help', 'version']);
const [first, ...rest] = process.argv.slice(2);
const cmd = first === '--help' || first === '-h' ? 'help' : first === '--version' || first === '-v' ? 'version' : first;
const flags = {}, args = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) {
    const [k, inline] = rest[i].slice(2).split(/=(.*)/s);
    if (inline !== undefined) flags[k] = inline;
    else flags[k] = !BOOLEAN.has(k) && rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true;
  } else args.push(rest[i]);
}

const root = findRoot() || process.cwd();
const config = loadConfig(findRoot());
const decksDir = path.join(root, config.decksDir);
const rel = p => path.relative(process.cwd(), p) || '.';
const TEMPLATES = fs.readdirSync(path.join(PKG_ROOT, 'templates')).map(f => path.basename(f, '.json'));

function die(msg) { console.error(`deckforge: ${msg}`); process.exit(1); }

// A deck is a folder name under decks/, or any path to a folder with deck.json.
// With no name, the most recently changed deck is used.
function deckPath(name) {
  if (!name) {
    const all = fs.existsSync(decksDir)
      ? fs.readdirSync(decksDir).filter(d => fs.existsSync(path.join(decksDir, d, 'deck.json')))
        .sort((a, b) => fs.statSync(path.join(decksDir, a, 'deck.json')).mtimeMs - fs.statSync(path.join(decksDir, b, 'deck.json')).mtimeMs)
      : [];
    if (!all.length) die('No decks found. Create one with `deckforge new my-talk`, or try `deckforge demo`.');
    return path.join(decksDir, all.at(-1));
  }
  const p = fs.existsSync(path.join(name, 'deck.json')) ? name : path.join(decksDir, name);
  if (!fs.existsSync(path.join(p, 'deck.json'))) die(`No deck.json in ${rel(p)}. Create it with \`deckforge new ${path.basename(name)}\`.`);
  return path.resolve(p);
}

function printIssues(issues) {
  if (!issues.length) return console.log('Lint: clean.');
  for (const i of issues) console.log(`${i.level === 'error' ? 'ERROR' : 'warn '}  slide ${String(i.slide).padStart(2)}  ${i.rule.padEnd(16)} ${i.message}`);
  const e = issues.filter(i => i.level === 'error').length;
  console.log(`\n${e} error(s), ${issues.length - e} warning(s).`);
}

async function startServer(dir, { editor = false, watch = false, open = false } = {}) {
  const port = Number(flags.port || (editor ? 8687 : 8686));
  const srv = createServer({ deckDir: dir, config, root, editor, watch, port, host: flags.host || '127.0.0.1' });
  const url = await srv.listen();
  if (open) openBrowser(url);
  return url;
}

const commands = {
  init() {
    const dir = path.join(process.cwd(), '.deckforge');
    if (fs.existsSync(path.join(dir, 'config.json'))) return console.log('This folder already has .deckforge/config.json.');
    writeJSON(path.join(dir, 'config.json'), { ...DEFAULT_CONFIG, project: path.basename(process.cwd()) });
    fs.mkdirSync(path.join(process.cwd(), DEFAULT_CONFIG.decksDir), { recursive: true });
    const gi = path.join(process.cwd(), '.gitignore');
    const lines = ['.deckforge/context/', '.deckforge/state.json', `${DEFAULT_CONFIG.decksDir}/*/build/`, `${DEFAULT_CONFIG.decksDir}/*/*.pdf`];
    const cur = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : '';
    const missing = lines.filter(l => !cur.includes(l));
    if (missing.length) fs.appendFileSync(gi, `${cur && !cur.endsWith('\n') ? '\n' : ''}# deckforge\n${missing.join('\n')}\n`);
    console.log(`Created .deckforge/config.json and ${DEFAULT_CONFIG.decksDir}/.
Next: \`deckforge new my-talk\`, then \`deckforge edit my-talk\`.`);
  },

  new() {
    const type = flags.type || flags.template || 'blank';
    if (!TEMPLATES.includes(type)) die(`Unknown template "${type}". Choose one of: ${TEMPLATES.join(', ')}.`);
    const name = args[0] || `${new Date().toISOString().slice(0, 10)}-${type}`;
    const dir = path.join(decksDir, name);
    if (fs.existsSync(path.join(dir, 'deck.json'))) die(`${rel(dir)} already exists.`);
    const tpl = readJSON(path.join(PKG_ROOT, 'templates', `${type}.json`));
    if (flags.title) tpl.title = flags.title;
    writeJSON(path.join(dir, 'deck.json'), tpl);
    console.log(`Created ${rel(path.join(dir, 'deck.json'))}
Edit it visually:   deckforge edit ${name}
Or by hand, live:   deckforge serve ${name} --watch --open`);
  },

  async edit() {
    const dir = deckPath(args[0]);
    const url = await startServer(dir, { editor: true, open: !flags['no-open'] });
    console.log(`Editing ${rel(path.join(dir, 'deck.json'))} at ${url}
Changes save to deck.json and the preview updates as you type. Press Ctrl+C to stop.`);
  },

  async build() {
    const dir = deckPath(args[0]);
    const r = await build(dir, config, root);
    r.warnings.forEach(w => console.log(`warn  ${w}`));
    console.log(`Built ${r.slides} slides: ${rel(r.out)}`);
  },

  lint() {
    const issues = lint(deckPath(args[0]), config);
    printIssues(issues);
    if (issues.some(i => i.level === 'error')) process.exitCode = 1;
  },

  async snap() {
    const { outDir, report } = await snap(deckPath(args[0]));
    report.slides.forEach(s => s.problems.forEach(p => console.log(`slide ${String(s.slide).padStart(2)}  ${p}`)));
    report.renderErrors.forEach(e => console.log(`slide ${String(e.slide).padStart(2)}  ${e.kind}: ${e.message}`));
    console.log(`Screenshots and report.json in ${rel(outDir)}`);
  },

  // build + lint + snap in one go
  async check() {
    args[0] = deckPath(args[0]);
    await commands.build();
    commands.lint();
    try { await commands.snap(); }
    catch (e) { console.log(`Skipped screenshots: ${e.message}`); }
  },

  async pdf() {
    const dir = deckPath(args[0]);
    await build(dir, config, root);
    const out = await pdf(dir, { out: typeof flags.out === 'string' ? flags.out : undefined, steps: !!flags.steps });
    console.log(`Saved ${rel(out)}`);
  },

  async serve() {
    const dir = deckPath(args[0]);
    const watch = !!flags.watch;
    const url = await startServer(dir, { watch, open: !!flags.open });
    console.log(`Presenting ${rel(dir)} at ${url}${watch ? '\nWatching deck.json: save it and the page reloads.' : ''}
Keys: arrows move, S speaker notes, Esc overview, F fullscreen. Press Ctrl+C to stop.`);
  },

  async demo() {
    const dir = path.resolve(args[0] || 'deckforge-demo');
    const target = path.join(dir, 'deck.json');
    if (fs.existsSync(target) && !flags.force) {
      console.log(`Using the existing demo in ${rel(dir)} (add --force to start it over).`);
    } else {
      fs.mkdirSync(dir, { recursive: true });
      fs.copyFileSync(path.join(PKG_ROOT, 'examples', 'sad-demo', 'deck.json'), target);
      console.log(`Copied the demo deck to ${rel(target)}`);
    }
    const url = await startServer(dir, { watch: true, open: !flags['no-open'] });
    console.log(`
The demo is running at ${url}

  Right arrow or Space   next slide          S     speaker notes
  Esc                    overview of slides  F     fullscreen

Open ${rel(target)} in a text editor, change a headline and save:
the page reloads with your change. Or press Ctrl+C and run
\`deckforge edit ${rel(dir)}\` to edit it visually.`);
  },

  async doctor() {
    const checks = await doctor({ root: findRoot(), config });
    const icon = { ok: '✓', warn: '–', fail: '✗' };
    for (const c of checks) {
      console.log(`${icon[c.status]} ${c.name.padEnd(20)} ${c.detail}`);
      if (c.fix && c.status !== 'ok') console.log(`  ${''.padEnd(20)} ${c.fix}`);
    }
    const failed = checks.filter(c => c.status === 'fail');
    console.log(failed.length ? '\nFix the ✗ items above, then run `deckforge doctor` again.'
      : '\nReady. Try `deckforge demo`. Items marked – are optional.');
    if (failed.length) process.exitCode = 1;
  },

  themes() {
    const about = {
      aurora: 'dark stage, glowing accents, particle background, lively motion (default)',
      drafting: 'light and quiet, each slide styled like a drawing sheet; prints well'
    };
    for (const name of Object.keys(THEMES)) console.log(`${name.padEnd(10)} ${about[name] || ''}`);
    console.log('\nSet one in .deckforge/config.json ("theme": { "name": "drafting" }) or in a deck ("theme": "drafting").');
  },

  collect() {
    const { out, context } = collect(root, config, { since: flags.since });
    console.log(`Wrote ${rel(out)}: ${context.commits.length} commits since ${context.since.slice(0, 10)}, ${context.docs.length} docs.`);
    if (context.github.note) console.log(context.github.note);
  },

  mark() { console.log(`Standup marker set to ${mark(root, flags.at)}`); },

  version() { console.log(readJSON(path.join(PKG_ROOT, 'package.json')).version); },

  help() {
    console.log(`DeckForge: slide decks as data, presented with reveal.js

Getting started
  doctor                       Check your setup and say how to fix anything missing
  demo [folder]                Copy the demo deck to ./deckforge-demo and open it live
  init                         Set up deckforge in this folder (.deckforge/config.json, decks/)
  new [name] [--type T]        Start a deck from a template (${TEMPLATES.join(' | ')}; default blank)

Making a deck
  edit [deck]                  Open the visual editor in your browser
  serve [deck] [--watch] [--open] [--port N] [--host H]
                               Present the deck; --watch reloads it when deck.json changes
  build [deck]                 Render deck.json to build/index.html (works offline)
  pdf [deck] [--out F] [--steps]
                               Export a PDF; --steps gives every click its own page
  themes                       List the themes

Checking a deck
  lint [deck]                  Check text density, headlines and settings
  snap [deck]                  Screenshot every slide and look for overflow
  check [deck]                 build + lint + snap

Project history (for status updates)
  collect [--since DATE]       Gather git and GitHub facts into .deckforge/context/latest.json
  mark [--at ISO]              Record that a standup happened; the next collect starts here

[deck] is a folder name under ${config.decksDir}/ or a path to a folder with deck.json.
Leave it out to use the deck you changed most recently.
Docs: https://github.com/AidanP771/deckforge#readme`);
  }
};

const fn = commands[cmd || 'help'];
if (!fn) { console.error(`deckforge: unknown command "${cmd}".\n`); commands.help(); process.exit(1); }
Promise.resolve(fn()).catch(e => die(e.message));
