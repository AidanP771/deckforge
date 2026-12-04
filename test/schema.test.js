import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMA, COMMON_FIELDS, MOTION_FIELDS, blankSlide } from '../src/schema.js';
import { layouts } from '../src/render.js';
import { lintDeck } from '../src/lint.js';

test('the editor schema covers exactly the layouts render.js knows', () => {
  assert.deepEqual(Object.keys(SCHEMA).sort(), Object.keys(layouts).sort());
});

test('every field has a key, type and label', () => {
  const all = [...Object.values(SCHEMA).flatMap(l => l.fields), ...COMMON_FIELDS, ...MOTION_FIELDS];
  for (const f of all) {
    assert.ok(f.key && f.type && f.label, JSON.stringify(f));
    if (f.type === 'items') assert.ok(f.fields?.length, f.key);
    if (f.type === 'select') assert.ok(f.options?.length, f.key);
  }
});

test('a new slide of each layout passes lint with no errors', () => {
  for (const layout of Object.keys(SCHEMA)) {
    const errors = lintDeck({ title: 'T', slides: [blankSlide(layout)] }).filter(i => i.level === 'error');
    assert.deepEqual(errors, [], layout);
  }
});
