import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeJSON } from '../src/util.js';
import { loadConfig } from '../src/config.js';

/** A throwaway deck folder. PlantUML points at a closed port so builds stay offline. */
export function tempDeck(deck) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deckforge-test-'));
  writeJSON(path.join(dir, 'deck.json'), deck);
  return dir;
}

export function testConfig(over = {}) {
  const c = loadConfig(null);
  return { ...c, ...over, plantuml: { jar: null, server: 'http://127.0.0.1:9' }, style: { ...c.style, ...over.style } };
}
