import fs from 'node:fs';
import path from 'node:path';
import { readJSON } from './util.js';

export const DEFAULT_CONFIG = {
  project: 'Untitled project',
  team: [],
  docs: ['README.md', 'docs'],
  decksDir: 'decks',
  // name is a theme in themes/ (aurora | drafting); mode and accent override its defaults.
  theme: { name: 'aurora', mode: null, accent: null },
  // Passed to Reveal.initialize over the theme's defaults; a deck's "reveal" wins over this.
  reveal: {},
  // Lint limits. requireSources and banEmDash are opt-in house rules.
  style: { maxWords: 35, maxPoints: 5, maxHeadlineChars: 90, requireSources: false, banEmDash: false },
  github: { project: { owner: null, number: null } },
  plantuml: { jar: null, server: 'https://www.plantuml.com/plantuml' }
};

// Walk up from cwd to find the repo's .deckforge folder.
export function findRoot(start = process.cwd()) {
  let dir = path.resolve(start);
  while (true) {
    if (fs.existsSync(path.join(dir, '.deckforge', 'config.json'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export function loadConfig(root) {
  const user = root ? readJSON(path.join(root, '.deckforge', 'config.json'), {}) : {};
  return {
    ...DEFAULT_CONFIG, ...user,
    theme: { ...DEFAULT_CONFIG.theme, ...user.theme },
    reveal: { ...DEFAULT_CONFIG.reveal, ...user.reveal },
    style: { ...DEFAULT_CONFIG.style, ...user.style },
    github: { ...DEFAULT_CONFIG.github, ...user.github },
    plantuml: { ...DEFAULT_CONFIG.plantuml, ...user.plantuml }
  };
}
