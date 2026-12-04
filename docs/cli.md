# Command reference

```
deckforge <command> [deck] [--flags]
```

**`[deck]`** can be:

- a folder name under `decks/`, such as `my-talk`
- a path to any folder that contains a `deck.json`, such as `../talks/intro`
- left out, to use the deck you changed most recently

Flags take a value with a space or `=`: `--port 9000` and `--port=9000` both work.
`deckforge --help` prints a summary, and `deckforge --version` prints the version.

## Getting started

### `doctor`

Checks Node, the installed packages, the browser used for PDF and screenshots, PlantUML, git,
the GitHub CLI and your project config. Each missing item comes with how to fix it. It exits
with status 1 only if something deckforge needs is missing.

### `demo [folder]`

Copies the sample deck to `./deckforge-demo` (or the folder you name), builds it, serves it
with live reload and opens your browser. If the folder already has the demo, it's reused.

| Flag | Effect |
|---|---|
| `--force` | Copy a fresh demo over the existing one |
| `--no-open` | Don't open the browser |
| `--port N` | Use port N (default 8686) |

### `init`

Creates `.deckforge/config.json` and a `decks/` folder in the current folder, and adds build
output to `.gitignore`. See [configuration](configuration.md).

### `new [name]`

Creates `decks/<name>/deck.json` from a template. Without a name, uses today's date.

| Flag | Effect |
|---|---|
| `--type T` | `blank` (default), `standup` or `present` |
| `--title "…"` | Set the deck title |

## Making a deck

### `edit [deck]`

Opens the [visual editor](visual-editor.md) at `http://127.0.0.1:8687/`.

| Flag | Effect |
|---|---|
| `--port N` | Use port N (default 8687) |
| `--no-open` | Don't open the browser |
| `--host H` | Listen on another address. Only do this on a network you trust: anyone who can reach the editor can change the deck. |

### `serve [deck]`

Builds the deck, then serves it at `http://127.0.0.1:8686/`.

| Flag | Effect |
|---|---|
| `--watch` | Rebuild whenever `deck.json`, `images/` or `media/` change, and reload the browser on the same slide |
| `--open` | Open the browser |
| `--port N` | Use port N (default 8686) |
| `--host H` | Listen on another address, such as `0.0.0.0` to present from another device on your network |

Build errors during `--watch` appear as a red bar at the bottom of the page and in the
terminal; fix `deck.json` and save to clear them.

### `build [deck]`

Renders `deck.json` to `build/index.html`, with reveal.js, fonts, scripts and your images
copied into `build/`. The folder works offline and can be zipped, emailed or uploaded to any
static web host. PlantUML diagrams are rendered here; if that fails you get a warning and the
slide shows the error.

### `pdf [deck]`

Builds the deck, then exports `decks/<name>/<name>.pdf` through a headless browser. Needs
Playwright's browser (`npx playwright install chromium`) or `DECKFORGE_CHROME`.

| Flag | Effect |
|---|---|
| `--out file.pdf` | Write the PDF somewhere else |
| `--steps` | One page per click, instead of one page per slide with every step shown |

### `themes`

Lists the themes and how to choose one.

## Checking a deck

### `lint [deck]`

Static checks that need no browser:

| Rule | Level | Catches |
|---|---|---|
| `deck-title`, `empty`, `headline` | error | Missing title, no slides, slide without a headline |
| `theme`, `transition`, `steps`, `visibility` | error | Settings with values deckforge doesn't know |
| `diagram`, `chart` | error | A diagram with no source, a chart with no series |
| `todo` | error | Template placeholders still present |
| `density`, `points`, `board`, `people`, `table` | warning | Too much text or too many items |
| `headline-length`, `headline-topic` | warning | Long headlines, or one- or two-word topic labels |
| `takeaway` | warning | A diagram or chart without a caption |
| `motion`, `auto-animate`, `draw`, `lines` | warning | Too much motion, or settings that have no effect |
| `standup-length` | warning | A standup deck longer than seven slides |
| `sources`, `em-dash` | opt-in | See `style` in [configuration](configuration.md) |

Exits with status 1 if there are errors, so you can use it in CI.

### `snap [deck]`

Opens the built deck in a headless browser, shows every slide's final state, and saves
`build/snaps/01.png`, `02.png` and so on. It also writes `build/snaps/report.json` and prints
problems:

- content that overflows its slide or runs past the edge, including text that spills out
  of its box (a long URL in a headline, for example)
- diagrams scaled so small their text is hard to read
- Mermaid or chart errors

### `check [deck]`

`build`, then `lint`, then `snap`. If no browser is available, the screenshots are skipped
with a note and the rest still runs.

## Project history

These two commands help with recurring status decks, such as a weekly standup built from
what happened in the repo.

### `collect`

Writes `.deckforge/context/latest.json`, which contains:

- commits since the last `mark` (or the last seven days), with per-author totals
- merged and open pull requests, closed and open issues, and milestones, if the
  [GitHub CLI](https://cli.github.com) is installed and logged in (`gh auth login`)
- items from a GitHub Project board, if `github.project` is set in your config
- a list of the files in your `docs` folders

| Flag | Effect |
|---|---|
| `--since YYYY-MM-DD` | Start from this date instead |

Read the file and copy what matters into your deck, or use it from a
[script](scripting.md).

### `mark`

Records "a standup happened now", so the next `collect` starts from this point.
`--at 2026-10-15T09:00:00Z` records a different time.
