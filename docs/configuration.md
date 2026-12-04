# Configuration

`deckforge init` creates `.deckforge/config.json` in the current folder. Every deckforge
command run in that folder, or in any folder below it, uses these settings. Without a config
file, deckforge uses the defaults below and keeps decks in `./decks`.

Settings in a deck's own `deck.json` (`theme`, `reveal`, `team`, `project`) override the
config for that deck.

## Defaults

```json
{
  "project": "Untitled project",
  "team": [],
  "docs": ["README.md", "docs"],
  "decksDir": "decks",
  "theme": { "name": "aurora", "mode": null, "accent": null },
  "reveal": {},
  "style": { "maxWords": 35, "maxPoints": 5, "maxHeadlineChars": 90, "requireSources": false, "banEmDash": false },
  "github": { "project": { "owner": null, "number": null } },
  "plantuml": { "jar": null, "server": "https://www.plantuml.com/plantuml" }
}
```

You only need to include the keys you change. Nested objects such as `theme` and `style` are
merged with the defaults, so `{ "style": { "maxWords": 50 } }` keeps the other style limits.

## Keys

| Key | What it does |
|---|---|
| `project` | Name shown in slide footers. `init` sets it to the folder name. |
| `team` | Names shown on title slides. |
| `decksDir` | Folder that holds your decks, relative to the config's folder. |
| `theme.name` | `aurora` or `drafting`. See [themes and motion](themes-and-motion.md). |
| `theme.mode` | `dark` or `light`, to override the theme's default. |
| `theme.accent` | Any CSS color, to replace the theme's accent color. |
| `reveal` | Options passed to `Reveal.initialize` for every deck, such as `{ "transition": "fade" }`. |
| `style.maxWords` | Body words per slide before `lint` warns. Boards, people and tables get 2.5 times this; cards get 1.5 times. |
| `style.maxPoints` | Points per slide before `lint` warns. |
| `style.maxHeadlineChars` | Headline length before `lint` warns. |
| `style.requireSources` | `true` makes `lint` warn when a content slide has no `sources`. Useful when every claim must be traceable. |
| `style.banEmDash` | `true` makes an em dash (—) a lint error, if your style guide forbids them. |
| `docs` | Files and folders `collect` lists in its inventory. |
| `github.project` | `{ "owner": "your-org", "number": 3 }` to include a GitHub Project board in `collect`. |
| `plantuml.jar` | Path to `plantuml.jar` to render PlantUML offline (needs Java). |
| `plantuml.server` | PlantUML server used when no jar is set. |

## Environment variables

| Variable | What it does |
|---|---|
| `DECKFORGE_CHROME` | Path to a Chrome or Chromium executable for `pdf`, `snap` and `doctor`, so you don't need Playwright's browser download. On macOS: `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`. |

## Offline PlantUML

1. Install Java (for example from [adoptium.net](https://adoptium.net)).
2. Download `plantuml.jar` from [plantuml.com/download](https://plantuml.com/download).
3. Point the config at it:

```json
{ "plantuml": { "jar": "/Users/you/tools/plantuml.jar" } }
```

Run `deckforge doctor` to confirm it's found.
