import { esc, inline } from './util.js';

// Every renderer returns the inner HTML of a slide body.
// Diagrams are emitted as placeholders and resolved later (mermaid in the
// browser, plantuml at build time), charts as JSON for Chart.js.

let uid = 0;
const id = p => `${p}${++uid}`;

export function visual(v = {}) {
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
    return `<pre class="viz viz-code"><code class="language-${esc(v.lang || '')}">${esc(v.code)}</code></pre>`;
  }
  if (v.html) return `<div class="viz">${v.html}</div>`;
  return '';
}

const headline = s => s.headline ? `<h2 class="headline">${inline(s.headline)}</h2>` : '';
const caption = s => s.caption ? `<p class="caption">${inline(s.caption)}</p>` : '';

function pointList(points = []) {
  return `<ul class="points">${points.map(p => {
    const t = typeof p === 'string' ? { text: p } : p;
    return `<li><span class="pt">${inline(t.text)}</span>${t.sub ? `<span class="sub">${inline(t.sub)}</span>` : ''}</li>`;
  }).join('')}</ul>`;
}

const STATUS = { done: 'Done', doing: 'In progress', blocked: 'Blocked', todo: 'Up next' };

export const layouts = {
  title: s => `
    <div class="title-wrap">
      ${s.kicker ? `<p class="kicker">${inline(s.kicker)}</p>` : ''}
      <h1>${inline(s.title || s.headline)}</h1>
      ${s.subtitle ? `<p class="subtitle">${inline(s.subtitle)}</p>` : ''}
    </div>`,

  section: s => `<div class="section-wrap"><h2 class="section-title">${inline(s.headline || s.title)}</h2>${caption(s)}</div>`,

  statement: s => `<div class="statement-wrap"><p class="statement">${inline(s.headline)}</p>${s.sub ? `<p class="statement-sub">${inline(s.sub)}</p>` : ''}</div>`,

  points: s => `${headline(s)}<div class="slide-body">${pointList(s.points)}${caption(s)}</div>`,

  split: s => `${headline(s)}<div class="slide-body split ${s.flip ? 'flip' : ''}">
      <div class="split-text">${pointList(s.points)}</div>
      <div class="split-visual">${visual(s.visual)}</div>
    </div>${caption(s)}`,

  diagram: s => `${headline(s)}<div class="slide-body fill">${visual({ mermaid: s.mermaid, plantuml: s.plantuml, ...(s.visual || {}) })}</div>${caption(s)}`,

  chart: s => `${headline(s)}<div class="slide-body fill">${visual({ chart: s.chart })}</div>${caption(s)}`,

  metrics: s => `${headline(s)}<div class="slide-body"><div class="metrics m${(s.metrics || []).length}">${(s.metrics || []).map(m => `
      <div class="metric">
        <span class="value">${esc(m.value)}</span>
        <span class="label">${inline(m.label)}</span>
        ${m.delta ? `<span class="delta ${String(m.delta).trim().startsWith('-') ? 'down' : 'up'}">${esc(m.delta)}</span>` : ''}
      </div>`).join('')}</div>${caption(s)}</div>`,

  board: s => {
    const cols = s.columns || ['done', 'doing', 'blocked'];
    return `${headline(s)}<div class="slide-body"><div class="board c${cols.length}">${cols.map(c => `
      <div class="col status-${esc(c)}">
        <h3>${esc(STATUS[c] || c)} <span class="count">${(s[c] || []).length}</span></h3>
        <ul>${(s[c] || []).map(it => {
          const t = typeof it === 'string' ? { text: it } : it;
          return `<li><span class="pt">${inline(t.text)}</span>${t.owner || t.ref ? `<span class="meta">${[t.owner, t.ref].filter(Boolean).map(esc).join(', ')}</span>` : ''}</li>`;
        }).join('')}</ul>
      </div>`).join('')}</div></div>`;
  },

  people: s => `${headline(s)}<div class="slide-body"><div class="people n${(s.people || []).length}">${(s.people || []).map(p => `
      <div class="person">
        <h3>${esc(p.name)}</h3>
        ${p.done ? `<p><span class="k">Did</span>${inline(p.done)}</p>` : ''}
        ${p.next ? `<p><span class="k">Next</span>${inline(p.next)}</p>` : ''}
        ${p.blockers ? `<p class="blocker"><span class="k">Blocked by</span>${inline(p.blockers)}</p>` : ''}
      </div>`).join('')}</div></div>`,

  timeline: s => `${headline(s)}<div class="slide-body"><ol class="timeline">${(s.items || []).map(it => `
      <li class="status-${esc(it.status || 'todo')}">
        <span class="date">${esc(it.date || '')}</span>
        <span class="tick"></span>
        <span class="pt">${inline(it.label)}</span>
      </li>`).join('')}</ol>${caption(s)}</div>`,

  table: s => `${headline(s)}<div class="slide-body"><div class="table-wrap"><table>
      <thead><tr>${(s.columns || []).map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead>
      <tbody>${(s.rows || []).map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>${caption(s)}</div>`,

  code: s => `${headline(s)}<div class="slide-body fill">${visual({ code: s.code, lang: s.lang })}</div>${caption(s)}`,

  html: s => `${headline(s)}<div class="slide-body">${s.html || ''}</div>`
};

function titleBlock(deck, i, n) {
  const m = deck.meta || {};
  const pad = x => String(x).padStart(2, '0');
  const cells = [
    ['Project', deck.project || deck.title],
    ['Sheet', `${pad(i + 1)} of ${pad(n)}`],
    m.rev && ['Rev', m.rev],
    m.date && ['Date', m.date]
  ].filter(Boolean);
  return `<footer class="title-block">${cells.map(([k, v]) =>
    `<div class="tb-cell"><span class="tb-k">${esc(k)}</span><span class="tb-v">${esc(v)}</span></div>`).join('')}</footer>`;
}

export function renderSlide(slide, deck, i, n) {
  const fn = layouts[slide.layout || 'points'];
  if (!fn) throw new Error(`Slide ${i + 1}: unknown layout "${slide.layout}". Known: ${Object.keys(layouts).join(', ')}`);
  const isTitle = slide.layout === 'title';
  const people = isTitle && (slide.people || deck.team || []).length
    ? `<div class="tb-cell tb-people"><span class="tb-k">Team</span><span class="tb-v">${(slide.people || deck.team).map(p => esc(p.name || p)).join(', ')}</span></div>` : '';
  const sources = (slide.sources || []).length
    ? `\n\nSources: ${slide.sources.join(', ')}` : '';
  const notes = (slide.notes || '') + sources;
  return `<section class="layout-${esc(slide.layout || 'points')}" ${slide.id ? `id="${esc(slide.id)}"` : ''} data-index="${i}">
  <div class="sheet">${fn(slide)}</div>
  ${isTitle ? titleBlock(deck, i, n).replace('</footer>', people + '</footer>') : titleBlock(deck, i, n)}
  ${notes.trim() ? `<aside class="notes">${esc(notes.trim())}</aside>` : ''}
</section>`;
}
