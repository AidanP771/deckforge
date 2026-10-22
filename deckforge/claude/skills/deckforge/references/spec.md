# deck.json reference

```jsonc
{
  "title": "Deck title (browser tab)",
  "project": "Shown in the footer; defaults to config.project",
  "type": "standup | present",
  "meta": { "rev": "git sha (auto)", "date": "YYYY-MM-DD (auto)" },
  "team": ["Names", "shown on the title slide"],
  "theme": "aurora",            // or { "name": "aurora | drafting", "mode": "dark | light", "accent": "#hex" }
  "reveal": { },                // optional Reveal.initialize options, e.g. { "transition": "fade" }
  "css": "optional extra CSS",
  "slides": [ /* see layouts */ ]
}
```

Themes: `aurora` (default) is a dark stage with an indigo-to-pink glow, a live particle
background and staggered entrances; use it for presentations and demos. `drafting` is a
quiet light theme where each slide is a drawing sheet with a title block; use it when the
user wants a plain, printable look. Set the theme in `.deckforge/config.json` (`theme.name`)
or per deck.

Every slide accepts: `layout`, `id`, `notes` (speaker notes), `sources` (array of strings,
appended to notes), `eyebrow` (short uppercase label above the headline, e.g. "The problem").
Text fields accept inline markdown: `**bold**`, `*em*`, `` `code` ``, `[t](url)`.

| layout | fields | use for |
|---|---|---|
| `title` | `kicker`, `title`, `subtitle`, `people?` | opening |
| `section` | `headline`, `caption?` | divider between acts |
| `statement` | `headline`, `sub?` | the problem, the big claim, the close |
| `points` | `headline`, `points[]` (string or `{text, sub}`), `caption?` | fallback; max 5 |
| `split` | `headline`, `points[]`, `visual`, `flip?`, `visualStep?` | explanation beside a diagram/chart/image |
| `diagram` | `headline`, `mermaid` or `plantuml`, `caption`, `draw?` | UML, DFD, ERD, sequence, state |
| `chart` | `headline`, `chart`, `caption` | trends, comparisons |
| `metrics` | `headline`, `metrics[]` `{value, label, delta?}` (2 to 4) | sprint numbers; numeric values count up |
| `cards` | `headline`, `cards[]` `{kicker?, title, text?}` (2 to 6) | options, features, problems side by side |
| `board` | `headline`, `done[]`, `doing[]`, `blocked[]` items `{text, owner?, ref?}`, `columns?` | standup status |
| `people` | `headline`, `people[]` `{name, done?, next?, blockers?}` (max 6) | standup round |
| `timeline` | `headline`, `items[]` `{date, label, status: done/doing/todo}` | milestones, plan |
| `table` | `headline`, `columns[]`, `rows[][]` (max 8 rows) | requirements, feasibility |
| `code` | `headline`, `code`, `lang`, `lines?`, `caption?` | short snippets (under 12 lines) |
| `html` | `headline?`, `html` | escape hatch; avoid |

`visual` (for `split`) is one of: `{ "mermaid": "..." }`, `{ "plantuml": "..." }`,
`{ "chart": {...} }`, `{ "image": "images/x.png", "alt": "..." }`, `{ "code": "...", "lang": "ts" }`.
Images go in `decks/<name>/images/`.

`chart`: `{ "type": "bar|line|doughnut", "labels": [], "series": [{ "name", "values": [], "dashed?" }],
"stacked?", "horizontal?", "xLabel?", "yLabel?" }`. Colors come from the theme. Put the series
you want noticed first. Charts animate in each time their slide opens.

PlantUML: write the body only (no `@startuml` needed). Renders at build time via
`config.plantuml.jar` (offline, needs Java) or the PlantUML server, styled to match the theme.

## Motion and reveal.js features

These map straight onto reveal.js, so everything reveal.js does with them works: speaker view
(`S`), overview (`Esc`), PDF export (`?print-pdf`), zoom (`Alt`+click), search (`Ctrl+Shift+F`).

| field | on | does |
|---|---|---|
| `steps` | points, split, metrics, cards, board, people, timeline, table | each item appears on its own click. `true` uses `stepStyle` (default `fade-up`); or name a style |
| `stepStyle` | same | default style when `steps` is `true` |
| `step` | an item | override for one item: a style, `true`, or `false` to show it from the start |
| `stepIndex` | an item | reveal several items on the same click (same number) |
| `visualStep` | split | the visual appears after the points (`true` or a style) |
| `autoAnimate` | any slide | reveal.js morphs matching elements into the next slide that also has it. Headlines and eyebrows match automatically; give items the same `id` to match them. Use a string to pair specific slides |
| `autoAnimateRestart` | any slide | break an auto-animate chain here |
| `draw` | diagram, split | diagram edges draw themselves after the diagram fades in |
| `lines` | code | step through highlighted lines, e.g. `"1|2-3|4"` |
| `transition` | any slide | override the deck transition: `none`, `fade`, `slide`, `convex`, `concave`, `zoom`, or `"zoom-in fade-out"` |
| `transitionSpeed` | any slide | `default`, `fast`, `slow` |
| `background` | any slide | a color, a CSS gradient, an image path or a video path; or `{ color, gradient, image, video, iframe, interactive, size, position, opacity }`. `{ "iframe": "media/page.html", "interactive": true }` fills the slide with a live, clickable page (e.g. an Archify viewer); put it on the lower slide of a `stack` so the presenter can step down into it |
| `particles` | any slide (aurora) | strength of the particle background, 0 to 1 (default .3; 1 on title and close) |
| `visibility` | any slide | `"uncounted"` for backup slides after the close, `"hidden"` to skip a slide |
| `autoSlide` | any slide | advance after this many milliseconds |
| `state` | any slide | adds a class to the page while the slide is shown (for deck `css`) |
| `class` | any slide | extra class on the slide's `<section>` |

Step styles: `fade-up` (default), `fade-in`, `fade-down`, `fade-left`, `fade-right`, `slide-in`,
`pop`, `grow`, `shrink`, `strike`, `semi-fade-out`, `fade-in-then-semi-out`, `current-visible`,
`highlight-red`, `highlight-green`, `highlight-blue` and the `highlight-current-*` variants.

Vertical stacks: an entry `{ "stack": [slide, slide] }` in `slides` becomes a reveal.js vertical
stack (press down to go deeper). Use it for optional detail the presenter may skip, never for
the main story, since the right arrow passes over the lower slides.

Example: a problem slide that morphs into the detail, then builds.

```json
{ "layout": "statement", "autoAnimate": true, "eyebrow": "The problem", "headline": "Students check four systems to answer one question" },
{ "layout": "cards", "autoAnimate": true, "eyebrow": "The problem", "headline": "Students check four systems to answer one question",
  "steps": true, "cards": [{ "title": "LMS page", "text": "Deadlines" }, { "title": "Email", "text": "Changes" }] }
```
