import { esc, inline } from './util.js';

// Every renderer returns the inner HTML of a slide body.
// Diagrams are emitted as placeholders and resolved later (mermaid in the
// browser, plantuml at build time), charts as JSON for Chart.js.
// Motion is plain reveal.js markup: fragments, data-id for auto-animate, and
// data-* attributes on the <section>. The browser runtime only starts Reveal.

let uid = 0;
const id = p => `${p}${++uid}`;

// Fragment styles: reveal.js built-ins plus the three the themes add.
export const STEP_STYLES = new Set([
  'fade-in', 'fade-out', 'fade-up', 'fade-down', 'fade-left', 'fade-right', 'fade-in-then-out',
  'fade-in-then-semi-out', 'semi-fade-out', 'current-visible', 'grow', 'shrink', 'strike',
  'highlight-red', 'highlight-green', 'highlight-blue', 'highlight-current-red',
  'highlight-current-green', 'highlight-current-blue', 'slide-in', 'pop'
]);

const cls = (...names) => {
  const c = names.filter(Boolean).join(' ').trim();
  return c ? ` class="${esc(c)}"` : '';
};
const obj = it => typeof it === 'string' ? { text: it } : (it || {});

// A slide's "steps" makes each item a fragment; an item's own "step" overrides it
// (a style name, true for the slide default, or false to show it from the start).
function frag(s, item) {
  const own = item && typeof item === 'object' && 'step' in item ? item.step : undefined;
  const v = own !== undefined ? own : s.steps;
  if (!v) return '';
  return `fragment ${v === true ? (s.stepStyle || 'fade-up') : v}`;
}
const fragIndex = item => item && item.stepIndex != null ? ` data-fragment-index="${Number(item.stepIndex)}"` : '';
const dataId = item => item && item.id ? ` data-id="${esc(item.id)}"` : '';

export function visual(v = {}, s = {}) {
  if (v.mermaid || v.kind === 'mermaid') {
    return `<div class="viz viz-mermaid" data-mermaid="${esc(v.mermaid ?? v.code)}"></div>`;
  }
  if (v.plantuml || v.kind === 'plantuml') {
    return `<div class="viz viz-plantuml" data-plantuml="${esc(v.plantuml ?? v.code)}"></div>`;
  }
  if (v.chart || v.kind === 'chart') {
    const c = v.chart ?? v;
    return `<div class="viz viz-chart"><canvas id="${id('chart')}" data-chart="${esc(JSON.stringify(c))}"></canvas></div>`;
  }
  if (v.image || v.kind === 'image') {
    return `<figure class="viz viz-image"><img src="${esc(v.image ?? v.src)}" alt="${esc(v.alt || '')}"></figure>`;
  }
  if (v.code || v.kind === 'code') {
    // "lines" steps through highlighted lines with the reveal.js highlight plugin, e.g. "1|2-3|4"
    const lines = v.lines ?? s.lines;
    const ln = lines ? ` data-line-numbers="${esc(lines === true ? '' : lines)}"` : '';
    return `<pre class="viz viz-code"><code class="language-${esc(v.lang || 'plaintext')}"${ln} data-noescape>${esc(v.code)}</code></pre>`;
  }
  if (v.html) return `<div class="viz">${v.html}</div>`;
  return '';
}

const eyebrow = s => s.eyebrow ? `<p class="eyebrow" data-id="eyebrow">${inline(s.eyebrow)}</p>` : '';
const headline = s => s.headline
  ? `${eyebrow(s)}<h2 class="headline" data-id="headline">${inline(s.headline)}</h2>` : eyebrow(s);
const caption = s => s.caption ? `<p class="caption">${inline(s.caption)}</p>` : '';

function pointList(s, points = s.points || []) {
  return `<ul class="points">${points.map(p => {
    const t = obj(p);
    return `<li${cls(frag(s, t))}${fragIndex(t)}${dataId(t)}><span class="pt">${inline(t.text)}</span>${t.sub ? `<span class="sub">${inline(t.sub)}</span>` : ''}</li>`;
  }).join('')}</ul>`;
}

// "14", "92%", "$1.2k", "-3" count up when the slide opens; anything else is shown as is.
function metricValue(v) {
  const m = String(v ?? '').match(/^([^\d-]*)(-?\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (!m) return `<span class="value">${esc(v)}</span>`;
  const num = m[2].replace(/,/g, '');
  const dp = (num.split('.')[1] || '').length;
  return `<span class="value" data-count="${esc(num)}" data-dp="${dp}" data-prefix="${esc(m[1])}" data-suffix="${esc(m[3])}">${esc(v)}</span>`;
}

const STATUS = { done: 'Done', doing: 'In progress', blocked: 'Blocked', todo: 'Up next' };

export const layouts = {
  title: s => `
    <div class="title-wrap">
      ${s.kicker ? `<p class="kicker">${inline(s.kicker)}</p>` : ''}
      <h1 data-id="title">${inline(s.title || s.headline)}</h1>
      ${s.subtitle ? `<p class="subtitle">${inline(s.subtitle)}</p>` : ''}
    </div>`,

  section: s => `<div class="section-wrap">${eyebrow(s)}<h2 class="section-title" data-id="headline">${inline(s.headline || s.title)}</h2>${caption(s)}</div>`,

  // h2 like every other headline: auto-animate pairs elements by tag name and data-id
  statement: s => `<div class="statement-wrap">${eyebrow(s)}<h2 class="statement" data-id="headline">${inline(s.headline)}</h2>${s.sub ? `<p class="statement-sub">${inline(s.sub)}</p>` : ''}</div>`,

  points: s => `${headline(s)}<div class="slide-body">${pointList(s)}${caption(s)}</div>`,

  split: s => `${headline(s)}<div class="slide-body split ${s.flip ? 'flip' : ''}">
      <div class="split-text">${pointList(s)}</div>
      <div class="split-visual${s.visualStep ? ` fragment ${s.visualStep === true ? 'fade-up' : esc(s.visualStep)}` : ''}">${visual(s.visual, s)}</div>
    </div>${caption(s)}`,

  diagram: s => `${headline(s)}<div class="slide-body fill">${visual({ mermaid: s.mermaid, plantuml: s.plantuml, ...(s.visual || {}) }, s)}</div>${caption(s)}`,

  chart: s => `${headline(s)}<div class="slide-body fill">${visual({ chart: s.chart })}</div>${caption(s)}`,

  metrics: s => `${headline(s)}<div class="slide-body"><div class="metrics m${(s.metrics || []).length}">${(s.metrics || []).map(m => `
      <div${cls('metric', frag(s, m))}${fragIndex(m)}${dataId(m)}>
        ${metricValue(m.value)}
        <span class="label">${inline(m.label)}</span>
        ${m.delta ? `<span class="delta ${String(m.delta).trim().startsWith('-') ? 'down' : 'up'}">${esc(m.delta)}</span>` : ''}
      </div>`).join('')}</div>${caption(s)}</div>`,

  cards: s => `${headline(s)}<div class="slide-body"><div class="cards n${(s.cards || []).length}">${(s.cards || []).map((c, i) => `
      <div${cls('card', frag(s, c))}${fragIndex(c)}${dataId(c)} style="--i:${i}">
        ${c.kicker ? `<span class="card-kicker">${inline(c.kicker)}</span>` : ''}
        <h3>${inline(c.title)}</h3>
        ${c.text ? `<p>${inline(c.text)}</p>` : ''}
      </div>`).join('')}</div>${caption(s)}</div>`,

  board: s => {
    const cols = s.columns || ['done', 'doing', 'blocked'];
    return `${headline(s)}<div class="slide-body"><div class="board c${cols.length}">${cols.map(c => `
      <div class="col status-${esc(c)}">
        <h3>${esc(STATUS[c] || c)} <span class="count">${(s[c] || []).length}</span></h3>
        <ul>${(s[c] || []).map(it => {
          const t = obj(it);
          return `<li${cls(frag(s, t))}${fragIndex(t)}${dataId(t)}><span class="pt">${inline(t.text)}</span>${t.owner || t.ref ? `<span class="meta">${[t.owner, t.ref].filter(Boolean).map(esc).join(', ')}</span>` : ''}</li>`;
        }).join('')}</ul>
      </div>`).join('')}</div></div>`;
  },

  people: s => `${headline(s)}<div class="slide-body"><div class="people n${(s.people || []).length}">${(s.people || []).map(p => `
      <div${cls('person', frag(s, p))}${fragIndex(p)}${dataId(p)}>
        <h3>${esc(p.name)}</h3>
        ${p.done ? `<p><span class="k">Did</span>${inline(p.done)}</p>` : ''}
        ${p.next ? `<p><span class="k">Next</span>${inline(p.next)}</p>` : ''}
        ${p.blockers ? `<p class="blocker"><span class="k">Blocked by</span>${inline(p.blockers)}</p>` : ''}
      </div>`).join('')}</div></div>`,

  timeline: s => `${headline(s)}<div class="slide-body"><ol class="timeline">${(s.items || []).map((it, i) => `
      <li${cls(`status-${it.status || 'todo'}`, frag(s, it))}${fragIndex(it)}${dataId(it)} style="--i:${i}">
        <span class="date">${esc(it.date || '')}</span>
        <span class="tick"></span>
        <span class="pt">${inline(it.label)}</span>
      </li>`).join('')}</ol>${caption(s)}</div>`,

  table: s => `${headline(s)}<div class="slide-body"><div class="table-wrap"><table>
      <thead><tr>${(s.columns || []).map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead>
      <tbody>${(s.rows || []).map(r => `<tr${cls(frag(s, null))}>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>${caption(s)}</div>`,

  code: s => `${headline(s)}<div class="slide-body fill">${visual({ code: s.code, lang: s.lang }, s)}</div>${caption(s)}`,

  html: s => `${headline(s)}<div class="slide-body">${s.html || ''}</div>`
};

function titleBlock(deck, i, n) {
  const m = deck.meta || {};
  const pad = x => String(x).padStart(2, '0');
  const cells = [
    ['Project', deck.project || deck.title],
    ['Sheet', `${pad(i + 1)} of ${pad(n)}`, 'tb-sheet'],
    m.rev && ['Rev', m.rev],
    m.date && ['Date', m.date]
  ].filter(Boolean);
  return `<footer class="title-block">${cells.map(([k, v, c]) =>
    `<div class="tb-cell${c ? ` ${c}` : ''}"><span class="tb-k">${esc(k)}</span><span class="tb-v">${esc(v)}</span></div>`).join('')}</footer>`;
}

// "interactive" with "iframe" lets the audience click inside the embedded page
const BG_KEYS = ['color', 'gradient', 'image', 'video', 'iframe', 'interactive', 'size', 'position', 'repeat', 'opacity', 'transition'];
function background(bg) {
  if (!bg) return {};
  if (typeof bg !== 'string') return bg;
  if (/^(linear|radial|conic)-gradient\(/.test(bg)) return { gradient: bg };
  if (/\.(mp4|webm|mov)(\?|$)/i.test(bg)) return { video: bg };
  if (/\.(png|jpe?g|gif|svg|webp|avif)(\?|$)/i.test(bg) || /^(https?:|images\/|media\/)/.test(bg)) return { image: bg };
  return { color: bg };
}

// reveal.js per-slide features, written as the data-* attributes Reveal reads itself.
function sectionAttrs(s) {
  const a = [];
  const add = (k, v = '') => a.push(v === '' ? k : `${k}="${esc(v)}"`);
  if (s.transition) add('data-transition', s.transition);
  if (s.transitionSpeed) add('data-transition-speed', s.transitionSpeed);
  if (s.autoAnimate) {
    add('data-auto-animate');
    if (typeof s.autoAnimate === 'string') add('data-auto-animate-id', s.autoAnimate);
  }
  if (s.autoAnimateRestart) add('data-auto-animate-restart');
  if (s.state) add('data-state', s.state);
  if (s.autoSlide) add('data-autoslide', s.autoSlide);
  if (s.visibility) add('data-visibility', s.visibility);
  if (s.particles != null) add('data-particles', s.particles);
  const bg = background(s.background);
  for (const k of BG_KEYS) if (bg[k] != null) add(`data-background-${k}`, bg[k]);
  return a.length ? ' ' + a.join(' ') : '';
}

export function renderSlide(slide, deck, i, n) {
  const fn = layouts[slide.layout || 'points'];
  if (!fn) throw new Error(`Slide ${i + 1}: unknown layout "${slide.layout}". Known: ${Object.keys(layouts).join(', ')}`);
  const isTitle = slide.layout === 'title';
  const people = isTitle && (slide.people || deck.team || []).length
    ? `<div class="tb-cell tb-people"><span class="tb-k">Team</span><span class="tb-v">${(slide.people || deck.team).map(p => `<span class="tb-name">${esc(p.name || p)}</span>`).join('')}</span></div>` : '';
  const sources = (slide.sources || []).length
    ? `\n\nSources: ${slide.sources.join(', ')}` : '';
  const notes = (slide.notes || '') + sources;
  const classes = [`layout-${slide.layout || 'points'}`, slide.draw && 'draw', slide.class].filter(Boolean).join(' ');
  return `<section class="${esc(classes)}" ${slide.id ? `id="${esc(slide.id)}"` : ''} data-index="${i}"${sectionAttrs(slide)}>
  <div class="frame">
  <div class="sheet">${fn(slide)}</div>
  ${isTitle ? titleBlock(deck, i, n).replace('</footer>', people + '</footer>') : titleBlock(deck, i, n)}
  </div>
  ${notes.trim() ? `<aside class="notes">${esc(notes.trim())}</aside>` : ''}
</section>`;
}

// A slide with "stack": [...] becomes a vertical stack (press down to go deeper).
// Sheet numbers count every leaf slide in reading order.
export function flatten(slides = []) {
  return slides.flatMap(s => Array.isArray(s.stack) ? s.stack : [s]);
}

export function renderDeck(deck) {
  const slides = deck.slides || [];
  const n = flatten(slides).length;
  let i = 0;
  return slides.map(s => Array.isArray(s.stack)
    ? `<section${sectionAttrs(s)}>\n${s.stack.map(c => renderSlide(c, deck, i++, n)).join('\n')}\n</section>`
    : renderSlide(s, deck, i++, n)).join('\n');
}
