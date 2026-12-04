# Changelog

## Unreleased

### Added

- A logo, and the name is now written DeckForge (the command stays `deckforge`).
- Embedded decks: when a slide shows another DeckForge deck in an iframe, next and previous
  (arrow keys, Page Up/Down, Space, presentation clickers) step through it first. `?embed`
  hides its controls. See "Embedding a deck in a slide" in the themes and motion guide.
- An end-to-end test of embedded-deck navigation.
- An end-to-end test of the visual editor in a real browser (skipped when no browser is installed).

### Changed

- Mermaid 11.4.1 → 11.17.2, which clears the high-severity `npm audit` warnings from its dependencies (DOMPurify, lodash-es).
- CI runs with a read-only token, and its jobs time out instead of hanging.
- The demo deck's title slide no longer names a specific university course.

### Fixed

- Code that steps through `lines` no longer changes the size of its box on the first click.
- `strike` steps draw the line through the middle of the text at its own size.
- `snap` now catches text that runs off a slide even when its box fits, such as a long URL in a headline.
- Words longer than a line (URLs, long identifiers) wrap instead of running off the slide.
- aurora: particles spread over the whole slide when a deck starts hidden, for example inside an iframe or a background tab.
- A deck embedded on a slide that isn't showing yet waits until it is shown before drawing, so its Mermaid diagrams no longer fail with "svg element not in render tree".

## 0.2.0

DeckForge is now a standalone tool that anyone can install and use.

### Added

- `deckforge edit`: a visual editor in the browser, with forms for every layout, a live
  preview, a JSON panel that shows what each change writes, and lint results.
- `deckforge serve --watch`: rebuilds when `deck.json` changes and reloads the browser on the
  same slide. Build errors show in the page. `--open` opens the browser.
- `deckforge demo`: copies the sample deck into a folder and opens it live, with no setup.
- `deckforge doctor`: checks your setup and says how to fix anything missing.
- `deckforge pdf`: PDF export through a headless browser, with `--steps` for one page per click.
- `deckforge themes` and `deckforge --version`.
- A `blank` template, now the default for `deckforge new`.
- A Node API: `lintDeck`, `pdf`, `createServer`, `SCHEMA` and `renderDeck` alongside the existing exports.
- Tests (`npm test`) and GitHub Actions CI on Linux, macOS and Windows.
- A full README, guides in `docs/`, `CONTRIBUTING.md` and an MIT `LICENSE`.
- README images generated from a new example deck, `examples/gallery`, with `npm run readme-images`.

### Changed

- The package now sits at the repository root, so you can install it with
  `npm install -g github:AidanP771/deckforge`.
- The `sources` and em-dash lint rules are now opt-in (`style.requireSources`, `style.banEmDash`).
- `serve` listens on `127.0.0.1` by default; use `--host` to share on your network.
- Dependencies are found even when npm hoists them into a parent project.
- Code slides that step through `lines` keep the theme's code size (reveal.js was shrinking them).
- The editor shows the deck path relative to where you started it.

### Removed

- The Claude Code skill, subagents and slash commands, and `deckforge install-claude`.

## 0.1.0

- First version: deck.json to reveal.js, the aurora and drafting themes, lint, snap,
  collect and mark.
