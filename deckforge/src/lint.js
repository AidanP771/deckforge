import path from 'node:path';
import { readJSON, words } from './util.js';

const textOf = s => {
  const parts = [s.sub, s.caption];
  for (const p of s.points || []) parts.push(typeof p === 'string' ? p : `${p.text} ${p.sub || ''}`);
  for (const c of ['done', 'doing', 'blocked', 'todo']) for (const it of s[c] || []) parts.push(typeof it === 'string' ? it : it.text);
  for (const p of s.people || []) parts.push(p.done, p.next, p.blockers);
  for (const m of s.metrics || []) parts.push(m.label);
  for (const it of s.items || []) parts.push(it.label);
  return parts.filter(Boolean).join(' ');
};

const NO_HEADLINE = new Set(['title', 'html']);
const CONTENT = new Set(['points', 'split', 'metrics', 'board', 'people', 'chart', 'table', 'timeline']);

/** Static checks that need no browser. Returns [{slide, level, rule, message}]. */
export function lint(deckDir, config) {
  const deck = readJSON(path.join(deckDir, 'deck.json'));
  const st = config.style;
  const issues = [];
  const add = (slide, level, rule, message) => issues.push({ slide, level, rule, message });

  if (!deck.title) add(0, 'error', 'deck-title', 'deck.json needs a "title".');
  const slides = deck.slides || [];
  if (!slides.length) add(0, 'error', 'empty', 'Deck has no slides.');
  if (deck.type === 'standup' && slides.length > 7) add(0, 'warn', 'standup-length', `Standup has ${slides.length} slides; aim for 4 to 6.`);

  slides.forEach((s, i) => {
    const n = i + 1, layout = s.layout || 'points';
    const body = textOf(s);
    if (!NO_HEADLINE.has(layout) && !s.headline && !s.title) add(n, 'error', 'headline', 'Missing headline.');
    if (s.headline && s.headline.length > st.maxHeadlineChars) add(n, 'warn', 'headline-length', `Headline is ${s.headline.length} chars (max ${st.maxHeadlineChars}). Tighten the claim.`);
    if (s.headline && words(s.headline) <= 2 && !['title', 'section', 'statement'].includes(layout)) add(n, 'warn', 'headline-topic', `Headline "${s.headline}" reads like a topic label. Make it a claim.`);
    const w = words(body);
    const limit = ['board', 'people', 'table'].includes(layout) ? st.maxWords * 2.5 : st.maxWords;
    if (w > limit) add(n, 'warn', 'density', `${w} words of body text (limit ${Math.round(limit)}). Split the slide or cut.`);
    if ((s.points || []).length > st.maxPoints) add(n, 'warn', 'points', `${s.points.length} points (max ${st.maxPoints}).`);
    for (const c of ['done', 'doing', 'blocked']) if ((s[c] || []).length > 6) add(n, 'warn', 'board', `${c} column has ${s[c].length} items; group or summarize.`);
    if ((s.people || []).length > 6) add(n, 'warn', 'people', 'More than 6 people on one slide; split it.');
    if ((s.rows || []).length > 8) add(n, 'warn', 'table', `${s.rows.length} table rows; 8 is about the readable max.`);
    if (layout === 'diagram' && !s.mermaid && !s.plantuml && !s.visual) add(n, 'error', 'diagram', 'Diagram slide has no mermaid or plantuml source.');
    if (layout === 'chart' && !(s.chart?.series || []).length) add(n, 'error', 'chart', 'Chart slide has no series.');
    if (['diagram', 'chart'].includes(layout) && !s.caption) add(n, 'warn', 'takeaway', 'Add a caption that states what the visual shows.');
    if (CONTENT.has(layout) && !(s.sources || []).length) add(n, 'warn', 'sources', 'No sources. Cite the commit, PR, issue or doc this came from.');
    if (/\bTODO\b/.test(JSON.stringify(s))) add(n, 'error', 'todo', 'Template placeholder still present.');
    if (st.banEmDash && /\u2014/.test(JSON.stringify(s))) add(n, 'error', 'em-dash', 'Contains an em dash; rewrite with a comma, colon or period.');
  });
  return issues;
}
