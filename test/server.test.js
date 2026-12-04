import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer } from '../src/server.js';
import { tempDeck, testConfig } from './helpers.js';

const deck = { title: 'Server test', slides: [{ layout: 'statement', headline: 'A headline worth saying' }] };

async function start(opts) {
  const dir = tempDeck(deck);
  const srv = createServer({ deckDir: dir, config: testConfig(), root: null, port: 0, log: () => {}, ...opts });
  const url = await srv.listen();
  return { dir, srv, url };
}

// Raw request so paths like /../ are sent as is (fetch would normalize them).
function raw(url, p) {
  const u = new URL(url);
  return new Promise((resolve, reject) => {
    http.get({ host: u.hostname, port: u.port, path: p }, res => { res.resume(); resolve(res.statusCode); }).on('error', reject);
  });
}

test('serve: presents the built deck and refuses paths outside it', async () => {
  const { srv, url } = await start({});
  try {
    const res = await fetch(url);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /Server test/);
    assert.equal(await raw(url, '/../deck.json'), 404);
    assert.equal(await raw(url, '/%2e%2e/deck.json'), 404);
  } finally { await srv.close(); }
});

test('editor: saves valid decks and rejects invalid ones', async () => {
  const { dir, srv, url } = await start({ editor: true });
  try {
    assert.match(await (await fetch(url)).text(), /deckforge editor/);
    const got = await (await fetch(`${url}api/deck`)).json();
    assert.equal(got.title, 'Server test');

    const bad = await fetch(`${url}api/deck`, { method: 'PUT', body: '{not json' });
    assert.equal(bad.status, 400);
    const noSlides = await fetch(`${url}api/deck`, { method: 'PUT', body: '{"title":"x"}' });
    assert.equal(noSlides.status, 400);

    const next = { ...deck, title: 'Saved from the editor' };
    const ok = await fetch(`${url}api/deck`, { method: 'PUT', body: JSON.stringify(next) });
    assert.equal(ok.status, 200);
    assert.ok(Array.isArray((await ok.json()).issues));
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'deck.json'), 'utf8')).title, 'Saved from the editor');

    const schema = await (await fetch(`${url}api/schema`)).json();
    assert.ok(schema.layouts.points && schema.blanks.points && schema.themes.includes('aurora'));
    assert.match(await (await fetch(`${url}deck/`)).text(), /EventSource/);
  } finally { await srv.close(); }
});

test('watch: a change to deck.json rebuilds and sends a reload event', async () => {
  const { dir, srv, url } = await start({ watch: true });
  try {
    const ctrl = new AbortController();
    const res = await fetch(`${url}__events`, { signal: ctrl.signal });
    const reader = res.body.getReader();
    await reader.read(); // ": connected"
    setTimeout(() => fs.writeFileSync(path.join(dir, 'deck.json'), JSON.stringify({ ...deck, title: 'Changed' })), 100);
    let text = '';
    const deadline = Date.now() + 10000;
    while (!text.includes('event: reload') && Date.now() < deadline) {
      const { value, done } = await reader.read();
      if (done) break;
      text += new TextDecoder().decode(value);
    }
    ctrl.abort();
    assert.match(text, /event: reload/);
    assert.match(fs.readFileSync(path.join(dir, 'build', 'index.html'), 'utf8'), /<title>Changed<\/title>/);
  } finally { await srv.close(); }
});
