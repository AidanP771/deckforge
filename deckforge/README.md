# deckforge

Slide decks from a project repo, built by an agent pipeline and rendered with Reveal.js.

A deck is `decks/<name>/deck.json`. The CLI does the deterministic work (collect repo
facts, render, lint, screenshot). Claude Code does the judgment work through one skill,
two subagents and two slash commands.

```
deckforge collect ─► deck-analyst ─► brief.md ─► Claude writes deck.json
                                                        │
             deck-critic ◄── deckforge check (build + lint + snap) ◄┘   (max 2 rounds)
```

## Install (once per machine)

```bash
cd deckforge
npm install
npm link                      # puts `deckforge` on your PATH
deckforge install-claude      # skill + agents + commands into ~/.claude
npx playwright install chromium   # optional: enables slide screenshots for the critic
```

If you already have Chrome and don't want another browser download, skip the last line and
set `DECKFORGE_CHROME=/path/to/chrome` instead.

## Set up a repo (once per repo)

```bash
cd your-group-repo
deckforge init                    # .deckforge/config.json, decks/, .gitignore entries
deckforge install-claude --project   # optional: commit .claude/ so teammates get /standup and /present
gh auth login                     # optional: PRs, issues, milestones, project board
```

Edit `.deckforge/config.json`: `team`, `docs` (folders with your models and requirements),
and `github.project` (owner and number) if you use a GitHub Project board. For offline
PlantUML (use case diagrams), download `plantuml.jar` and set `plantuml.jar` to its path.

## Use it

In Claude Code, inside the repo:

```
/standup
/standup since 2026-10-15 Teammate B is out this week
/present final-presentation docs/rubric.pdf 10 minutes
```

Or by hand:

```bash
deckforge new sprint-2 --type standup
deckforge check sprint-2      # build + lint + screenshots
deckforge serve sprint-2      # present; S = speaker notes; ?print-pdf then Ctrl+P = PDF
deckforge mark                # after the standup, so the next one starts from now
```

## Programmatic slides

`deck.json` is plain data, so scripts can write slides. From Node:

```js
import { build, loadConfig, findRoot } from 'deckforge';
const root = findRoot();
await build('decks/sprint-2', loadConfig(root), root);
```

See `claude/skills/deckforge/references/spec.md` for every layout and field, and
`examples/sad-demo/deck.json` for a deck that uses all of them.

## Layout of this package

```
bin/deckforge.js          CLI
src/collect.js            git + gh facts → .deckforge/context/latest.json
src/render.js             layouts and reveal.js attributes → HTML
src/build.js              deck.json → build/index.html (offline: assets copied in); theme list
src/lint.js               density, claim headlines, sources, em dashes, motion fields
src/snap.js               Playwright screenshots (final state) + overflow and diagram-scale checks
themes/base.css           structure every theme shares; never overrides reveal.js positioning
themes/aurora.css, .js    default theme: dark glow, glass cards, particle background
themes/drafting.css       quiet theme: each slide is a drawing sheet with a title block
themes/runtime.js         Mermaid, Chart.js, count-ups, diagram draw-in, Reveal init
templates/                standup and present skeletons
claude/                   skill, deck-analyst, deck-critic, /standup, /present
```

## Themes and motion

Decks are real reveal.js: slide transitions, fragments, auto-animate, backgrounds, vertical
stacks, speaker view, overview, zoom, search and PDF export all work, and `deck.json` can ask
for any of them per slide (`steps`, `autoAnimate`, `draw`, `lines`, `transition`, `background`,
`visibility`; see `spec.md`). deckforge never overrides how reveal.js positions or shows a
slide; layouts live inside each slide, so transitions stay clean.

- **aurora** (default): a dark stage with an indigo-to-pink glow, a particle field that
  reacts to the mouse, glass cards, and short staggered entrances. Numbers count up, charts
  animate in and diagrams can draw themselves.
- **drafting**: every slide is a sheet from a drawing set, with a title block showing the
  project, sheet number, git revision and date. Quiet and printable.

Pick one in `.deckforge/config.json` (`"theme": { "name": "drafting" }`) or per deck
(`"theme": "drafting"`). Override reveal.js options in `config.reveal` or a deck's `reveal`,
and add per-deck `css`. `deckforge snap` loads the deck with `?snap`, which shows each
slide's final state with motion off, so screenshots never catch a transition halfway.
