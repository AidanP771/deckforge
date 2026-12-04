<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.png">
    <img alt="DeckForge" src="docs/images/logo-light.png" width="440">
  </picture>
</h1>

<p align="center">
  <a href="https://github.com/AidanP771/deckforge/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/AidanP771/deckforge/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-818cf8"></a>
  <img alt="Node 18 or newer" src="https://img.shields.io/badge/node-%E2%89%A518-c084fc">
</p>

**Slide decks as data.** You describe your slides in a small JSON file, or fill in a visual
editor, and DeckForge turns them into a polished [reveal.js](https://revealjs.com)
presentation. It runs in any browser, works offline, and exports to PDF.

![A title slide made with DeckForge: "Offline sync doubled Atlas's weekly users" in the aurora theme](docs/images/hero.png)

```json
{ "layout": "metrics", "headline": "Sprint 2 closed 14 issues, six more than sprint 1",
  "metrics": [{ "value": "14", "label": "issues closed", "delta": "+6" }, { "value": "9", "label": "PRs merged" }] }
```

That one entry becomes a slide with big numbers that count up when it appears, styled by the
theme, with a footer, slide numbers and speaker notes. You don't have to write any HTML or CSS.

![Six slides from the gallery example: metrics, a line chart, a sequence diagram, cards, a status board and a split slide with a diagram](docs/images/gallery.png)

<p align="center"><sub>Every slide above is a few lines of JSON. See <a href="examples/gallery/deck.json">examples/gallery/deck.json</a>.</sub></p>

## Why DeckForge?

reveal.js is a great presentation engine, but building a good-looking deck with it means
writing HTML by hand. DeckForge keeps reveal.js and adds:

- **Layouts you fill in instead of design.** Title, statement, points, split, cards, metrics,
  charts, diagrams, tables, timelines, status boards and more.
- **Diagrams and charts from text.** Write [Mermaid](https://mermaid.js.org) or
  [PlantUML](https://plantuml.com) and get a themed diagram. Give a chart its numbers and
  get an animated Chart.js chart.
- **Themes that look finished.** `aurora` is dark and lively; `drafting` is quiet and
  printable. Switch with one line, and the same content restyles itself:

  ![The same two slides in the aurora theme and the drafting theme](docs/images/themes.png)
- **A visual editor** with a live preview, for people who would rather not touch JSON yet.
- **Checks before you present.** `lint` catches crowded slides and vague headlines, and
  `snap` screenshots every slide to find text that runs off the edge.
- **All of reveal.js, still there.** Click-by-click builds, auto-animate, transitions,
  backgrounds, speaker view, overview mode and PDF export. One key, `"steps": "pop"`, builds
  a slide like this:

  ![A cards slide building one card per click](docs/images/steps.png)

## Quick start

You need [Node.js](https://nodejs.org) 18 or newer and [git](https://git-scm.com). New to
these? The [getting started guide](docs/getting-started.md) walks through every step,
including installing them.

```bash
git clone https://github.com/AidanP771/deckforge.git
cd deckforge
npm install
npm link            # makes the `deckforge` command available everywhere
deckforge doctor    # checks your setup
deckforge demo      # opens the demo deck in your browser
```

`deckforge demo` copies the sample deck into a `deckforge-demo/` folder and opens it in your
browser. Use the arrow keys to move between slides and press **S** for speaker notes.
Change a headline in `deckforge-demo/deck.json`, save, and the slide updates.

> Can't run `npm link`? Use `node bin/deckforge.js` from inside the `deckforge` folder in place
> of `deckforge`, for example `node bin/deckforge.js demo`. See
> [troubleshooting](docs/troubleshooting.md).

## Make your own deck

```bash
cd my-project            # any folder you like
deckforge init           # sets up deckforge in this folder (optional, but recommended)
deckforge new my-talk    # creates decks/my-talk/deck.json from a starter template
```

Then pick the path that suits you.

### Beginner path: the visual editor

```bash
deckforge edit my-talk
```

Your browser opens the editor. Add slides, choose layouts, type your text and watch the
preview update.

![The visual editor: slide list, form for a metrics slide, live preview and the JSON panel](docs/images/editor.png)

 Everything saves straight to `deck.json`. The **JSON** panel shows what the
editor writes, so you learn the format as you go. When you're ready to present, press
**Present ↗**.

Read the [visual editor guide](docs/visual-editor.md) for a tour.

### Advanced path: deck.json and the command line

```bash
deckforge serve my-talk --watch --open   # live preview while you edit deck.json yourself
deckforge check my-talk                  # build, lint and screenshot every slide
deckforge pdf my-talk                    # decks/my-talk/my-talk.pdf
```

A deck is one JSON file:

```json
{
  "title": "Why we moved to one gradebook",
  "theme": "aurora",
  "slides": [
    { "layout": "title", "kicker": "Team update", "title": "One gradebook, everywhere" },
    { "layout": "statement", "eyebrow": "The problem", "headline": "Instructors entered every grade twice" },
    { "layout": "diagram", "headline": "Grades now flow one way", "draw": true,
      "mermaid": "flowchart LR\n  Instructor --> Gradebook --> Registrar",
      "caption": "One source of truth for students and the registrar" },
    { "layout": "points", "headline": "What changes for you", "steps": true,
      "points": ["Enter grades once", "Students see them the same day", { "text": "Registrar syncs nightly", "sub": "No more spreadsheets" }] }
  ]
}
```

Because a deck is plain data, you can also generate one from a script: turn a CSV into a chart
slide, or build a weekly status deck from your issue tracker. See [scripting](docs/scripting.md).

## Commands

| Command | What it does |
|---|---|
| `deckforge doctor` | Checks your setup and says how to fix anything missing |
| `deckforge demo [folder]` | Copies the demo deck into a folder and opens it with live reload |
| `deckforge init` | Sets up DeckForge in the current folder |
| `deckforge new [name] [--type blank\|standup\|present]` | Starts a new deck from a template |
| `deckforge edit [deck]` | Opens the visual editor |
| `deckforge serve [deck] [--watch] [--open]` | Presents a deck locally; `--watch` reloads when you save |
| `deckforge build [deck]` | Renders the deck to `build/index.html`, a self-contained folder you can share |
| `deckforge pdf [deck] [--steps]` | Exports a PDF |
| `deckforge lint [deck]` | Checks for crowded slides, vague headlines and invalid settings |
| `deckforge snap [deck]` | Screenshots every slide and reports overflow |
| `deckforge check [deck]` | `build` + `lint` + `snap` |
| `deckforge themes` | Lists the themes |
| `deckforge collect` / `mark` | Gathers git and GitHub activity for status updates |

Every flag is covered in the [command reference](docs/cli.md).

## Documentation

| Guide | Read it when |
|---|---|
| [Getting started](docs/getting-started.md) | You're installing DeckForge for the first time, or you're new to Node or reveal.js |
| [Visual editor](docs/visual-editor.md) | You want to build slides without writing JSON |
| [deck.json reference](docs/deck-json.md) | You want every layout and field, with examples |
| [Themes and motion](docs/themes-and-motion.md) | You want to change the look, or add builds, transitions and backgrounds |
| [Configuration](docs/configuration.md) | You want project-wide settings in `.deckforge/config.json` |
| [Command reference](docs/cli.md) | You want every command and flag |
| [Scripting](docs/scripting.md) | You want to generate or build decks from code |
| [Troubleshooting](docs/troubleshooting.md) | Something isn't working |

## Optional extras

- **PDF export and screenshots** use [Playwright](https://playwright.dev). `npm install`
  installs it; run `npx playwright install chromium` once to download its browser. If you
  already have Chrome installed, you can set `DECKFORGE_CHROME` to its path and skip the
  download.
- **PlantUML diagrams** render through the public PlantUML server by default, which needs
  an internet connection. To render offline, install Java and point `plantuml.jar` in your
  config at a downloaded `plantuml.jar`. Mermaid diagrams always work offline.

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how
to set up the project and run the tests.

## License

[MIT](LICENSE) © 2026 AidanP771
