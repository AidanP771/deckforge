import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build, resolveTheme } from '../src/build.js';
import { tempDeck, testConfig } from './helpers.js';

test('build writes an offline deck with every asset next to it', async () => {
  const dir = tempDeck({ title: 'Build test', slides: [{ layout: 'title', title: 'Hello' }, { layout: 'statement', headline: 'A <b>safe</b> headline' }] });
  const r = await build(dir, testConfig(), null);
  assert.equal(r.slides, 2);
  const html = fs.readFileSync(r.out, 'utf8');
  assert.match(html, /<title>Build test<\/title>/);
  assert.ok(!html.includes('<b>safe</b>'));
  for (const f of ['reveal.js', 'reveal.css', 'runtime.js', 'theme.css', 'mermaid.min.js', 'chart.umd.js']) {
    assert.ok(fs.existsSync(path.join(dir, 'build', 'assets', f)), f);
  }
  assert.ok(!/https?:\/\/[^"']+\.(js|css)/.test(html), 'no assets loaded from the network');
});

test('PlantUML failures become a warning and a visible message, not a crash', async () => {
  const dir = tempDeck({ title: 'P', slides: [{ layout: 'diagram', headline: 'Use cases', plantuml: 'actor A', caption: 'c' }] });
  const r = await build(dir, testConfig(), null);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /PlantUML/);
  assert.match(fs.readFileSync(r.out, 'utf8'), /PlantUML could not render/);
});

test('images/ and media/ are copied into the build', async () => {
  const dir = tempDeck({ title: 'I', slides: [{ layout: 'statement', headline: 'H' }] });
  fs.mkdirSync(path.join(dir, 'images'));
  fs.writeFileSync(path.join(dir, 'images', 'a.png'), 'x');
  await build(dir, testConfig(), null);
  assert.ok(fs.existsSync(path.join(dir, 'build', 'images', 'a.png')));
});

test('themes resolve deck over config over theme defaults', () => {
  const cfg = testConfig({ theme: { name: 'aurora', mode: null, accent: '#111111' }, reveal: { transition: 'fade' } });
  const t = resolveTheme({ theme: { name: 'drafting', mode: 'dark' }, reveal: { slideNumber: 'c' } }, cfg);
  assert.equal(t.name, 'drafting');
  assert.equal(t.mode, 'dark');
  assert.equal(t.accent, '#111111');
  assert.equal(t.reveal.transition, 'fade');
  assert.equal(t.reveal.slideNumber, 'c');
  assert.throws(() => resolveTheme({ theme: 'nope' }, cfg), /Unknown theme/);
});
