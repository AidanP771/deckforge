import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { PKG_ROOT, readJSON, writeJSON } from './util.js';
import { build, THEMES } from './build.js';
import { lintDeck } from './lint.js';
import { SCHEMA, COMMON_FIELDS, MOTION_FIELDS, blankSlide } from './schema.js';
import { STEP_STYLES } from './render.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.pdf': 'application/pdf'
};

// Added to the deck page when live reload is on. It is injected into the response
// only, so build/index.html on disk stays a clean, portable file.
const RELOAD_CLIENT = `<script>(() => {
  const es = new EventSource('/__events');
  let bar;
  es.addEventListener('reload', () => location.reload());
  es.addEventListener('build-error', e => {
    bar = bar || document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'deckforge-error' }));
    bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;margin:0;padding:12px 16px;background:#b91c1c;color:#fff;font:14px/1.4 ui-monospace,monospace;white-space:pre-wrap';
    bar.textContent = 'DeckForge could not build the deck:\\n' + JSON.parse(e.data).message;
  });
})();</script>`;

const MAX_BODY = 5 * 1024 * 1024;

/** Resolve `rel` inside `dir`, or return null if it would escape it. */
function inside(dir, rel) {
  const p = path.resolve(dir, '.' + path.sep + rel);
  return p === dir || p.startsWith(dir + path.sep) ? p : null;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('Request too large'), { status: 413 })); req.destroy(); }
      else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function validDeck(deck) {
  if (!deck || typeof deck !== 'object' || Array.isArray(deck)) return 'The deck must be a JSON object.';
  if (!Array.isArray(deck.slides)) return 'The deck needs a "slides" array.';
  return null;
}

/**
 * A local server for one deck.
 *   watch:  rebuild when the deck folder changes and tell open pages to reload
 *   editor: also serve the visual editor at / and the deck at /deck/
 * Binds to 127.0.0.1 unless a host is given, because the editor can write deck.json.
 */
export function createServer({ deckDir, config, root, watch = false, editor = false, host = '127.0.0.1', port = 8686, log = console.log }) {
  deckDir = path.resolve(deckDir);
  const buildDir = path.join(deckDir, 'build');
  const deckFile = path.join(deckDir, 'deck.json');
  const editorDir = path.join(PKG_ROOT, 'editor');
  const live = watch || editor;
  const clients = new Set();
  const watchers = [];
  let lastWritten = null;   // deck.json text the editor saved, to tell its own saves from outside edits
  let lastError = null;

  const send = (event, data = {}) => {
    const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of clients) res.write(msg);
  };

  // One build at a time; a change during a build queues exactly one more.
  let building = null, again = false, timer = null;
  async function rebuild() {
    if (building) { again = true; return building; }
    building = (async () => {
      try {
        const r = await build(deckDir, config, root);
        r.warnings.forEach(w => log(`warn  ${w}`));
        lastError = null;
        send('reload', { slides: r.slides });
      } catch (e) {
        lastError = e.message;
        log(`Build failed: ${e.message}`);
        send('build-error', { message: e.message });
      }
    })();
    await building;
    building = null;
    if (again) { again = false; return rebuild(); }
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(rebuild, 150); };

  function startWatching() {
    // Not recursive (unsupported on Linux before Node 20): the deck folder catches
    // deck.json saves, including editors that save by renaming, plus images/ and media/.
    const onChange = (dir) => (type, name) => {
      if (dir === deckDir && name && !['deck.json', 'images', 'media'].includes(name)) return;
      if (dir === deckDir && name === 'deck.json') {
        let text = null;
        try { text = fs.readFileSync(deckFile, 'utf8'); } catch { return; }
        if (text === lastWritten) return; // the editor's own save, already rebuilding
        if (editor) send('deck-changed');
      }
      schedule();
    };
    const watched = new Set();
    const watchDir = dir => {
      if (watched.has(dir) || !fs.existsSync(dir)) return;
      watched.add(dir);
      watchers.push(fs.watch(dir, onChange(dir)));
    };
    // images/ or media/ made after start: watch them from then on
    const addLater = onChange(deckDir);
    const top = (type, name) => {
      if (name === 'images' || name === 'media') watchDir(path.join(deckDir, name));
      addLater(type, name);
    };
    watched.add(deckDir);
    watchers.push(fs.watch(deckDir, top));
    watchDir(path.join(deckDir, 'images'));
    watchDir(path.join(deckDir, 'media'));
  }

  function serveFile(res, file, inject) {
    if (!file || !fs.existsSync(file)) return res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) return res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const headers = { 'Content-Type': type, 'Cache-Control': 'no-store' };
    if (inject && path.extname(file) === '.html') {
      const html = fs.readFileSync(file, 'utf8').replace('</body>', `${RELOAD_CLIENT}\n</body>`);
      return res.writeHead(200, headers).end(html);
    }
    res.writeHead(200, headers);
    fs.createReadStream(file).pipe(res);
  }

  const json = (res, status, data) => res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(data));

  async function api(req, res, route) {
    if (route === '/api/deck' && req.method === 'GET') return json(res, 200, readJSON(deckFile));
    if (route === '/api/deck' && req.method === 'PUT') {
      let deck;
      try { deck = JSON.parse(await readBody(req)); }
      catch (e) { return json(res, e.status || 400, { error: e.status ? e.message : `Invalid JSON: ${e.message}` }); }
      const problem = validDeck(deck);
      if (problem) return json(res, 400, { error: problem });
      writeJSON(deckFile, deck);
      lastWritten = fs.readFileSync(deckFile, 'utf8');
      schedule();
      return json(res, 200, { ok: true, issues: lintDeck(deck, config) });
    }
    if (route === '/api/lint' && req.method === 'POST') {
      let deck;
      try { deck = JSON.parse(await readBody(req)); } catch (e) { return json(res, 400, { error: e.message }); }
      return json(res, 200, { issues: lintDeck(deck, config) });
    }
    if (route === '/api/schema' && req.method === 'GET') {
      const blanks = Object.fromEntries(Object.keys(SCHEMA).map(l => [l, blankSlide(l)]));
      return json(res, 200, {
        layouts: SCHEMA, common: COMMON_FIELDS, motion: MOTION_FIELDS, blanks,
        themes: Object.keys(THEMES), stepStyles: [...STEP_STYLES], defaultTheme: config.theme.name,
        deckName: path.basename(deckDir), deckPath: path.relative(process.cwd(), deckFile) || 'deck.json'
      });
    }
    if (route === '/api/images' && req.method === 'GET') {
      const dir = path.join(deckDir, 'images');
      const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /\.(png|jpe?g|gif|svg|webp|avif)$/i.test(f)).map(f => `images/${f}`) : [];
      return json(res, 200, { images: files });
    }
    if (route === '/api/status' && req.method === 'GET') return json(res, 200, { error: lastError });
    return json(res, 404, { error: 'Unknown API route' });
  }

  // DNS rebinding guard: a web page can point its own domain at 127.0.0.1 and then
  // talk to this server as "same origin". Only answer to loopback names, unless the
  // user chose another --host on purpose.
  const loopback = ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host);
  const hostAllowed = h => {
    if (!loopback) return true;
    const name = String(h || '').replace(/:\d+$/, '');
    return ['127.0.0.1', 'localhost', '[::1]'].includes(name);
  };

  const server = http.createServer(async (req, res) => {
    try {
      if (!hostAllowed(req.headers.host)) return res.writeHead(403, { 'Content-Type': 'text/plain' }).end('Forbidden host');
      const url = new URL(req.url, 'http://localhost');
      const route = decodeURIComponent(url.pathname);
      if (route === '/__events' && live) {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
        res.write(': connected\n\n');
        if (lastError) res.write(`event: build-error\ndata: ${JSON.stringify({ message: lastError })}\n\n`);
        clients.add(res);
        req.on('close', () => clients.delete(res));
        return;
      }
      if (editor) {
        if (route.startsWith('/api/')) return await api(req, res, route);
        if (route === '/deck') return res.writeHead(302, { Location: '/deck/' }).end();
        if (route.startsWith('/deck/')) return serveFile(res, inside(buildDir, route.slice('/deck/'.length)), true);
        return serveFile(res, inside(editorDir, route === '/' ? 'index.html' : route.slice(1)), false);
      }
      return serveFile(res, inside(buildDir, route.slice(1)), live);
    } catch (e) {
      if (!res.headersSent) json(res, 500, { error: e.message });
      else res.end();
    }
  });

  return {
    server,
    rebuild,
    async listen() {
      // Always build first, so a deck edited since its last build is never shown stale.
      await rebuild();
      if (live) startWatching();
      await new Promise((resolve, reject) => {
        server.once('error', e => reject(e.code === 'EADDRINUSE'
          ? new Error(`Port ${port} is already in use. Try another one with --port ${port + 1}.`) : e));
        server.listen(port, host, resolve);
      });
      const shown = host === '0.0.0.0' || host === '::' ? 'localhost' : host;
      return `http://${shown}:${server.address().port}/`;
    },
    close() {
      clearTimeout(timer);
      watchers.forEach(w => w.close());
      for (const res of clients) res.end();
      clients.clear();
      return new Promise(r => server.close(() => r()));
    }
  };
}
