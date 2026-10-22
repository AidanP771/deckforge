#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { PKG_ROOT, writeJSON, copyDir, readJSON } from '../src/util.js';
import { DEFAULT_CONFIG, findRoot, loadConfig } from '../src/config.js';
import { collect, mark } from '../src/collect.js';
import { build } from '../src/build.js';
import { lint } from '../src/lint.js';
import { snap } from '../src/snap.js';

const [cmd, ...rest] = process.argv.slice(2);
const flags = {}, args = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) {
    const k = rest[i].slice(2);
    flags[k] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true;
  } else args.push(rest[i]);
}

const root = findRoot() || process.cwd();
const config = loadConfig(findRoot());
const decksDir = path.join(root, config.decksDir);
const deckPath = name => {
  if (!name) {
    const all = fs.existsSync(decksDir) ? fs.readdirSync(decksDir).filter(d => fs.existsSync(path.join(decksDir, d, 'deck.json'))).sort() : [];
    if (!all.length) die('No decks found. Create one with `deckforge new <name>`.');
    return path.join(decksDir, all.at(-1));
  }
  const p = fs.existsSync(path.join(name, 'deck.json')) ? name : path.join(decksDir, name);
  if (!fs.existsSync(path.join(p, 'deck.json'))) die(`No deck.json in ${p}`);
  return path.resolve(p);
};
function die(msg) { console.error(`deckforge: ${msg}`); process.exit(1); }

function printIssues(issues) {
  if (!issues.length) return console.log('Lint: clean.');
  for (const i of issues) console.log(`${i.level === 'error' ? 'ERROR' : 'warn '}  slide ${String(i.slide).padStart(2)}  ${i.rule.padEnd(16)} ${i.message}`);
  const e = issues.filter(i => i.level === 'error').length;
  console.log(`\n${e} error(s), ${issues.length - e} warning(s).`);
}

const commands = {
  init() {
    const dir = path.join(process.cwd(), '.deckforge');
    if (fs.existsSync(path.join(dir, 'config.json'))) return console.log('Already initialized.');
    const name = path.basename(process.cwd());
    writeJSON(path.join(dir, 'config.json'), { ...DEFAULT_CONFIG, project: name });
    fs.mkdirSync(path.join(process.cwd(), DEFAULT_CONFIG.decksDir), { recursive: true });
    const gi = path.join(process.cwd(), '.gitignore');
    const lines = ['.deckforge/context/', '.deckforge/state.json', `${DEFAULT_CONFIG.decksDir}/*/build/`];
    const cur = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : '';
    const missing = lines.filter(l => !cur.includes(l));
    if (missing.length) fs.appendFileSync(gi, `${cur && !cur.endsWith('\n') ? '\n' : ''}# deckforge\n${missing.join('\n')}\n`);
    console.log(`Created .deckforge/config.json. Edit "team" and "docs", then run \`deckforge install-claude --project\` to add the Claude Code commands to this repo.`);
  },

  new() {
    const type = flags.type || 'present';
    const name = args[0] || `${new Date().toISOString().slice(0, 10)}-${type}`;
    const dir = path.join(decksDir, name);
    if (fs.existsSync(path.join(dir, 'deck.json'))) die(`${name} already exists.`);
    const tpl = readJSON(path.join(PKG_ROOT, 'templates', `${type}.json`));
    tpl.title = flags.title || tpl.title;
    writeJSON(path.join(dir, 'deck.json'), tpl);
    console.log(path.relative(process.cwd(), path.join(dir, 'deck.json')));
  },

  collect() {
    const { out, context } = collect(root, config, { since: flags.since });
    console.log(`Wrote ${path.relative(process.cwd(), out)}: ${context.commits.length} commits since ${context.since.slice(0, 10)}, ${context.docs.length} docs.`);
    if (context.github.note) console.log(context.github.note);
  },

  mark() { console.log(`Standup marker set to ${mark(root, flags.at)}`); },

  async build() {
    const dir = deckPath(args[0]);
    const r = await build(dir, config, root);
    r.warnings.forEach(w => console.log(`warn  ${w}`));
    console.log(`Built ${r.slides} slides: ${path.relative(process.cwd(), r.out)}`);
  },

  lint() {
    const issues = lint(deckPath(args[0]), config);
    printIssues(issues);
    if (issues.some(i => i.level === 'error')) process.exitCode = 1;
  },

  async snap() {
    const { outDir, report } = await snap(deckPath(args[0]));
    const flagged = report.slides.filter(s => s.problems.length);
    flagged.forEach(s => s.problems.forEach(p => console.log(`slide ${String(s.slide).padStart(2)}  ${p}`)));
    report.renderErrors.forEach(e => console.log(`slide ${String(e.slide).padStart(2)}  ${e.kind}: ${e.message}`));
    console.log(`Screenshots and report.json in ${path.relative(process.cwd(), outDir)}`);
  },

  // build + lint + snap: the critic's single entry point
  async check() {
    const dir = deckPath(args[0]);
    args[0] = dir;
    await commands.build();
    commands.lint();
    try { await commands.snap(); }
    catch (e) { console.log(`Skipped screenshots: ${e.message}`); }
  },

  serve() {
    const dir = path.join(deckPath(args[0]), 'build');
    const port = Number(flags.port || 8686);
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
    http.createServer((req, res) => {
      let p = path.join(dir, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(dir)) return res.writeHead(403).end();
      if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
      if (!fs.existsSync(p)) return res.writeHead(404).end('Not found');
      res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(res);
    }).listen(port, () => console.log(`Presenting at http://localhost:${port}  (S = speaker notes, ?print-pdf then Ctrl+P = PDF)`));
  },

  'install-claude'() {
    const target = flags.project ? path.join(process.cwd(), '.claude') : path.join(os.homedir(), '.claude');
    copyDir(path.join(PKG_ROOT, 'claude'), target);
    console.log(`Installed skill, agents and commands into ${target}`);
  },

  help() {
    console.log(`deckforge <command>

  init                     Create .deckforge/config.json in this repo
  new [name] --type T      New deck from template (standup | present)
  collect [--since DATE]   Gather git and GitHub facts into .deckforge/context/latest.json
  mark [--at ISO]          Record that a standup happened (next collect starts here)
  build [deck]             Render deck.json to build/index.html (offline Reveal.js)
  lint [deck]              Static checks: density, headlines, sources, em dashes
  snap [deck]              Screenshot each slide and check overflow (needs Playwright)
  check [deck]             build + lint + snap
  serve [deck] [--port N]  Present locally
  install-claude [--project]  Copy skill, agents, commands to ~/.claude (or ./.claude)

[deck] is a folder name under ${DEFAULT_CONFIG.decksDir}/ or a path; defaults to the newest deck.`);
  }
};

const fn = commands[cmd || 'help'] || commands.help;
Promise.resolve(fn()).catch(e => die(e.message));
