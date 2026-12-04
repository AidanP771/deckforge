# Contributing to DeckForge

Thanks for helping. Bug reports, docs fixes, new layouts and new themes are all welcome.

## Set up

```bash
git clone https://github.com/AidanP771/deckforge.git
cd deckforge
npm install
npx playwright install chromium   # only needed to test pdf and snap
npm link                          # optional: use your working copy as `deckforge`
```

Run the tests:

```bash
npm test
```

The tests use Node's built-in test runner and need no network or browser. Before you open a
pull request, also check the demo end to end:

```bash
node bin/deckforge.js check examples/sad-demo
node bin/deckforge.js pdf examples/sad-demo
```

## README images

The images in `docs/images/` are generated from `examples/gallery/deck.json`. If you change
a theme or a layout, regenerate them so the README stays accurate:

```bash
npm run readme-images
```

## How the code is laid out

```
bin/deckforge.js     the CLI: argument parsing and one function per command
src/render.js        deck.json → slide HTML, one renderer per layout
src/build.js         writes build/index.html and copies reveal.js, fonts and theme files; the theme list
src/schema.js        every layout's fields, for the editor (kept in step with render.js by a test)
src/lint.js          static checks
src/server.js        the local server for serve, --watch and the editor
src/snap.js, pdf.js  headless-browser screenshots and PDF export (src/browser.js starts the browser)
src/doctor.js        setup checks
src/collect.js       git and GitHub facts for status decks
editor/              the visual editor: plain HTML, CSS and JS, no build step
themes/              base.css (shared structure), one CSS file per theme, runtime.js (browser side)
templates/           starter decks for `deckforge new`
examples/sad-demo/   the demo deck (`deckforge demo` copies it)
examples/gallery/    the deck the README images come from
scripts/             maintenance scripts, such as readme-images.mjs
docs/                user documentation
test/                node:test tests
```

## Adding a layout

1. Add a renderer to `layouts` in `src/render.js`. It returns the HTML inside the slide;
   use `headline(s)`, `caption(s)` and `inline()` for text so escaping stays consistent.
2. Style it in `themes/base.css`, plus each theme if needed.
3. Describe its fields in `SCHEMA` in `src/schema.js`, and give it a starter in
   `blankSlide()`. The schema test fails until you do.
4. If it has items that can build step by step, add it to `STEPPABLE` in `src/lint.js`.
5. Document it in `docs/deck-json.md` and, ideally, use it in the demo deck.

## Adding a theme

1. Create `themes/<name>.css`. Start from `drafting.css`; define the CSS variables
   (`--paper`, `--ink`, `--accent`, `--panel` and so on) that `runtime.js` reads for diagram
   and chart colors.
2. Optionally add `themes/<name>.js` for background effects. It runs before Reveal starts.
3. Register it in `THEMES` in `src/build.js`: light or dark mode, reveal.js defaults and
   PlantUML colors.
4. Add a line to `deckforge themes` in `bin/deckforge.js` and to `docs/themes-and-motion.md`.

Leave reveal.js's own slide positioning alone (don't set `position`, `top` or `transform` on
`section`), or transitions and PDF export break.

## Style

- Plain JavaScript (ES modules), no build step, no new runtime dependencies without a good
  reason.
- Error messages say what to do next, not just what went wrong.
- Docs are written for people: plain words, second person, a real example for every feature.

## Pull requests

Keep each pull request to one change, describe what it does and how you tested it, and
update the docs and `CHANGELOG.md` when behavior changes.
