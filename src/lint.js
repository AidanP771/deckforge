import path from 'node:path';
import { readJSON, words } from './util.js';
import { flatten, STEP_STYLES } from './render.js';
import { THEMES } from './build.js';
import { DEFAULT_CONFIG } from './config.js';

const textOf = s => {
  const parts = [s.sub, s.caption];
  for (const c of s.cards || []) parts.push(c.title, c.text);
  for (const p of s.points || []) parts.push(typeof p === 'string' ? p : `${p.text} ${p.sub || ''}`);
  for (const c of ['done', 'doing', 'blocked', 'todo']) for (const it of s[c] || []) parts.push(typeof it === 'string' ? it : it.text);
  for (const p of s.people || []) parts.push(p.done, p.next, p.blockers);
  for (const m of s.metrics || []) parts.push(m.label);
  for (const it of s.items || []) parts.push(it.label);
  return parts.filter(Boolean).join(' ');
};

const NO_HEADLINE = new Set(['title', 'html']);
const CONTENT = new Set(['points', 'split', 'metrics', 'cards', 'board', 'people', 'chart', 'table', 'timeline']);
// Layouts whose items can be revealed one at a time with "steps"
const STEPPABLE = new Set(['points', 'split', 'metrics', 'cards', 'board', 'people', 'timeline', 'table']);
const T = '(none|fade|slide|convex|concave|zoom)';
const TRANSITION = new RegExp(`^${T}(-in)?(\\s+${T}-out)?$|^${T}-in\\s+${T}-out$`);
const itemsOf = s => [...(s.points || []), ...(s.metrics || []), ...(s.cards || []), ...(s.people || []), ...(s.items || []),
  ...['done', 'doing', 'blocked', 'todo'].flatMap(c => s[c] || [])].filter(it => it && typeof it === 'object');

/** Static checks on a deck folder. Returns [{slide, level, rule, message}]. */
export function lint(deckDir, config) {
  return lintDeck(readJSON(path.join(deckDir, 'deck.json')), config);
}

/** Same checks on a deck object (the visual editor lints unsaved edits). */
export function lintDeck(deck, config = {}) {
  const st = { ...DEFAULT_CONFIG.style, ...config.style };
  config = { ...DEFAULT_CONFIG, ...config, theme: { ...DEFAULT_CONFIG.theme, ...config.theme } };
  const issues = [];
  const add = (slide, level, rule, message) => issues.push({ slide, level, rule, message });

  if (!deck.title) add(0, 'error', 'deck-title', 'deck.json needs a "title".');
  const themeName = typeof deck.theme === 'string' ? deck.theme : deck.theme?.name || config.theme.name;
  if (themeName && !THEMES[themeName]) add(0, 'error', 'theme', `Unknown theme "${themeName}". Known: ${Object.keys(THEMES).join(', ')}.`);
  const slides = flatten(deck.slides);
  if (!slides.length) add(0, 'error', 'empty', 'Deck has no slides.');
  // Count the main path only: lower slides in a vertical stack are optional detail
  const mainPath = (deck.slides || []).length;
  if (deck.type === 'standup' && mainPath > 7) add(0, 'warn', 'standup-length', `Standup has ${mainPath} slides; aim for 4 to 6.`);

  // Motion budget: one deck-wide transition, steps where order matters
  const custom = slides.filter(s => s.transition).length;
  if (slides.length >= 6 && custom > slides.length / 3) add(0, 'warn', 'motion', `${custom} slides set their own transition. Keep the deck transition and vary it only for emphasis (one or two slides).`);
  const stepped = slides.filter(s => s.steps).length;
  if (slides.length >= 6 && stepped > slides.length * 0.6) add(0, 'warn', 'motion', `${stepped} of ${slides.length} slides build step by step. Use steps only where order or suspense matters.`);

  slides.forEach((s, i) => {
    const n = i + 1, layout = s.layout || 'points';
    const body = textOf(s);
    const backup = ['uncounted', 'hidden'].includes(s.visibility);
    if (s.transition && !TRANSITION.test(s.transition)) add(n, 'error', 'transition', `Unknown transition "${s.transition}". Use none, fade, slide, convex, concave or zoom (optionally "zoom-in fade-out").`);
    for (const v of [s.steps, s.stepStyle, ...itemsOf(s).map(it => it.step)]) {
      if (typeof v === 'string' && !STEP_STYLES.has(v)) add(n, 'error', 'steps', `Unknown step style "${v}". Known: ${[...STEP_STYLES].join(', ')}.`);
    }
    if (s.steps && !STEPPABLE.has(layout)) add(n, 'warn', 'steps', `"steps" has no effect on a ${layout} slide. It works on ${[...STEPPABLE].join(', ')}.`);
    if (s.lines && layout !== 'code' && !s.visual?.code) add(n, 'warn', 'lines', '"lines" only applies to code.');
    if (s.draw && !['diagram', 'split'].includes(layout)) add(n, 'warn', 'draw', '"draw" only applies to diagram and split slides.');
    if (s.autoAnimate) {
      const key = typeof s.autoAnimate === 'string' ? s.autoAnimate : true;
      const pair = [slides[i - 1], slides[i + 1]].some(o => o && (typeof o.autoAnimate === 'string' ? o.autoAnimate : !!o.autoAnimate) === key);
      if (!pair) add(n, 'warn', 'auto-animate', 'autoAnimate needs a neighbouring slide with the same autoAnimate value, or nothing moves.');
    }
    if (s.visibility && !['hidden', 'uncounted'].includes(s.visibility)) add(n, 'error', 'visibility', 'visibility must be "hidden" or "uncounted".');
    if (!NO_HEADLINE.has(layout) && !s.headline && !s.title) add(n, 'error', 'headline', 'Missing headline.');
    if (s.headline && s.headline.length > st.maxHeadlineChars) add(n, 'warn', 'headline-length', `Headline is ${s.headline.length} chars (max ${st.maxHeadlineChars}). Tighten the claim.`);
    if (s.headline && words(s.headline) <= 2 && !['title', 'section', 'statement'].includes(layout)) add(n, 'warn', 'headline-topic', `Headline "${s.headline}" reads like a topic label. Make it a claim.`);
    const w = words(body);
    const limit = st.maxWords * (['board', 'people', 'table'].includes(layout) ? 2.5 : layout === 'cards' ? 1.5 : 1);
    if (w > limit) add(n, 'warn', 'density', `${w} words of body text (limit ${Math.round(limit)}). Split the slide or cut.`);
    if ((s.points || []).length > st.maxPoints) add(n, 'warn', 'points', `${s.points.length} points (max ${st.maxPoints}).`);
    for (const c of ['done', 'doing', 'blocked']) if ((s[c] || []).length > 6) add(n, 'warn', 'board', `${c} column has ${s[c].length} items; group or summarize.`);
    if ((s.people || []).length > 6) add(n, 'warn', 'people', 'More than 6 people on one slide; split it.');
    if ((s.rows || []).length > 8) add(n, 'warn', 'table', `${s.rows.length} table rows; 8 is about the readable max.`);
    if (layout === 'diagram' && !s.mermaid && !s.plantuml && !s.visual) add(n, 'error', 'diagram', 'Diagram slide has no mermaid or plantuml source.');
    if (layout === 'chart' && !(s.chart?.series || []).length) add(n, 'error', 'chart', 'Chart slide has no series.');
    if (['diagram', 'chart'].includes(layout) && !s.caption) add(n, 'warn', 'takeaway', 'Add a caption that states what the visual shows.');
    if (st.requireSources && CONTENT.has(layout) && !backup && !(s.sources || []).length) add(n, 'warn', 'sources', 'No sources. Cite the commit, PR, issue or doc this came from.');
    if (/\bTODO\b/.test(JSON.stringify(s))) add(n, 'error', 'todo', 'Template placeholder still present.');
    if (st.banEmDash && /\u2014/.test(JSON.stringify(s))) add(n, 'error', 'em-dash', 'Contains an em dash; rewrite with a comma, colon or period.');
  });
  return issues;
}
