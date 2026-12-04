import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig, findRoot, DEFAULT_CONFIG } from '../src/config.js';
import { writeJSON } from '../src/util.js';

test('defaults apply without a project', () => {
  assert.deepEqual(loadConfig(null), loadConfig(null));
  assert.equal(loadConfig(null).theme.name, 'aurora');
  assert.equal(loadConfig(null).style.requireSources, false);
});

test('project settings merge over defaults, one level deep', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deckforge-cfg-'));
  writeJSON(path.join(root, '.deckforge', 'config.json'), { project: 'P', theme: { name: 'drafting' }, style: { maxWords: 50 } });
  const c = loadConfig(root);
  assert.equal(c.project, 'P');
  assert.equal(c.theme.name, 'drafting');
  assert.equal(c.theme.mode, null);
  assert.equal(c.style.maxWords, 50);
  assert.equal(c.style.maxPoints, DEFAULT_CONFIG.style.maxPoints);
});

test('findRoot walks up to the folder with .deckforge', () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'deckforge-root-')));
  writeJSON(path.join(root, '.deckforge', 'config.json'), {});
  const deep = path.join(root, 'a', 'b');
  fs.mkdirSync(deep, { recursive: true });
  assert.equal(findRoot(deep), root);
});
