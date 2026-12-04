import test from 'node:test';
import assert from 'node:assert/strict';
import { lintDeck } from '../src/lint.js';

const rules = (deck, config) => lintDeck(deck, config).map(i => i.rule);
const deck = slides => ({ title: 'T', slides });

test('a tidy deck is clean', () => {
  assert.deepEqual(rules(deck([{ layout: 'title', title: 'Hi' }, { layout: 'statement', headline: 'One clear point for the room' }])), []);
});

test('missing title, slides and headlines are errors', () => {
  const issues = lintDeck({ slides: [{ layout: 'points', points: ['a'] }] });
  assert.ok(issues.some(i => i.rule === 'deck-title' && i.level === 'error'));
  assert.ok(issues.some(i => i.rule === 'headline' && i.level === 'error'));
  assert.ok(rules({ title: 'T', slides: [] }).includes('empty'));
});

test('density, point count and topic headlines are warnings', () => {
  const long = Array(60).fill('word').join(' ');
  const r = rules(deck([{ layout: 'points', headline: 'Status', points: [long, 'b', 'c', 'd', 'e', 'f'] }]));
  assert.ok(r.includes('density'));
  assert.ok(r.includes('points'));
  assert.ok(r.includes('headline-topic'));
});

test('unknown themes, transitions and step styles are errors', () => {
  assert.ok(rules({ ...deck([{ layout: 'statement', headline: 'A real headline here' }]), theme: 'nope' }).includes('theme'));
  assert.ok(rules(deck([{ layout: 'statement', headline: 'A real headline here', transition: 'spin' }])).includes('transition'));
  assert.ok(rules(deck([{ layout: 'points', headline: 'A real headline here', steps: 'wobble', points: ['a'] }])).includes('steps'));
});

test('autoAnimate needs a partner slide', () => {
  const lonely = deck([{ layout: 'statement', headline: 'A real headline here', autoAnimate: true }, { layout: 'statement', headline: 'Another real headline' }]);
  assert.ok(rules(lonely).includes('auto-animate'));
  const pair = deck([{ layout: 'statement', headline: 'A real headline here', autoAnimate: true }, { layout: 'statement', headline: 'Another real headline', autoAnimate: true }]);
  assert.ok(!rules(pair).includes('auto-animate'));
});

test('sources and em dashes are opt-in rules', () => {
  const d = deck([{ layout: 'points', headline: 'A real headline — here', points: ['a'] }]);
  assert.ok(!rules(d).includes('sources'));
  assert.ok(!rules(d).includes('em-dash'));
  const strict = rules(d, { style: { requireSources: true, banEmDash: true } });
  assert.ok(strict.includes('sources'));
  assert.ok(strict.includes('em-dash'));
});

test('template placeholders are flagged', () => {
  assert.ok(rules(deck([{ layout: 'statement', headline: 'TODO: write this' }])).includes('todo'));
});
