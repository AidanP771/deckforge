# Scripting

A deck is plain JSON, so any program can write one. Then `deckforge build` (or the Node API
below) turns it into slides. This is how you make decks that update themselves: a weekly
metrics deck from a CSV export, a release deck from your changelog, or a status deck from
your issue tracker.

## Generate deck.json from any language

The simplest approach needs no DeckForge API at all. Write the file, then run the CLI.

```python
# make_deck.py: build a chart slide from a CSV with columns "month,signups"
import csv, json, pathlib

rows = list(csv.DictReader(open("signups.csv")))
deck = {
    "title": "Monthly signups",
    "slides": [
        {"layout": "title", "title": "Signups are growing", "subtitle": f"{rows[0]['month']} to {rows[-1]['month']}"},
        {"layout": "chart", "headline": f"{rows[-1]['signups']} signups last month",
         "chart": {"type": "line", "labels": [r["month"] for r in rows],
                   "series": [{"name": "Signups", "values": [int(r["signups"]) for r in rows]}]},
         "caption": "From the CRM export"},
    ],
}
out = pathlib.Path("decks/signups/deck.json")
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(deck, indent=2))
```

```bash
python make_deck.py && deckforge pdf signups
```

## The Node API

To call DeckForge from JavaScript, add it to your project:

```bash
npm install github:AidanP771/deckforge     # or: npm install /path/to/your/deckforge/clone
```

```js
import { build, lintDeck, loadConfig, findRoot } from 'deckforge';

const root = findRoot();              // the folder with .deckforge/, or null
const config = loadConfig(root);      // defaults merged with .deckforge/config.json

const { out, slides, warnings } = await build('decks/signups', config, root);
console.log(`Built ${slides} slides to ${out}`);
```

### Exports

| Export | What it does |
|---|---|
| `build(deckDir, config, root)` | Renders `deckDir/deck.json` to `deckDir/build/`. Returns `{ out, slides, warnings }`. `root` is used to read the git revision; pass `null` to skip it. |
| `lint(deckDir, config)` | Lints a deck folder. Returns `[{ slide, level, rule, message }]`; slide `0` means the whole deck. |
| `lintDeck(deck, config?)` | Same, for a deck object you have in memory. |
| `pdf(deckDir, { out?, steps? })` | Exports a built deck to PDF. Returns the path. Needs Playwright. |
| `snap(deckDir)` | Screenshots a built deck. Returns `{ outDir, report }`. Needs Playwright. |
| `createServer({ deckDir, config, root, watch?, editor?, port?, host? })` | The server behind `serve` and `edit`. Call `.listen()` (returns the URL) and `.close()`. |
| `collect(root, config, { since? })` | Gathers git and GitHub facts. Returns `{ out, context }`. |
| `mark(root, when?)`, `lastMark(root)` | Records or reads the last standup time. |
| `loadConfig(root)`, `findRoot(start?)`, `DEFAULT_CONFIG` | Configuration helpers. |
| `renderDeck(deck)`, `layouts` | The HTML renderers, if you want slide markup without a full build. |
| `SCHEMA`, `COMMON_FIELDS`, `MOTION_FIELDS` | A machine-readable description of every layout and field. |
| `THEMES` | The built-in themes. |

### Example: a weekly status deck from git

```js
import { collect, build, loadConfig, findRoot } from 'deckforge';
import fs from 'node:fs';

const root = findRoot();
const config = loadConfig(root);
const { context } = collect(root, config);

const authors = Object.entries(context.byAuthor).sort((a, b) => b[1].commits - a[1].commits);
const deck = {
  title: 'This week',
  slides: [
    { layout: 'metrics', headline: `${context.commits.length} commits since ${context.since.slice(0, 10)}`,
      metrics: [
        { value: String(context.commits.length), label: 'commits' },
        { value: String(authors.length), label: 'people contributing' }
      ] },
    { layout: 'points', headline: 'What landed',
      points: context.commits.slice(0, 5).map(c => ({ text: c.subject, sub: `${c.author}, ${c.sha}` })) }
  ]
};

fs.mkdirSync('decks/this-week', { recursive: true });
fs.writeFileSync('decks/this-week/deck.json', JSON.stringify(deck, null, 2));
await build('decks/this-week', config, root);
```

## Running in CI

`lint` exits with status 1 when there are errors, so you can check decks on every push.
In GitHub Actions:

```yaml
- run: npm install -g github:AidanP771/deckforge
- run: deckforge lint decks/my-talk
- run: deckforge build decks/my-talk
```

To export PDFs in CI, install Playwright's browser first:
`npx playwright install --with-deps chromium`.
