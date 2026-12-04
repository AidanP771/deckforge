# deck.json reference

A deck is a folder with a `deck.json` file in it. Images go in an `images/` folder next to
it, and videos or embedded pages go in `media/`.

```
decks/my-talk/
├── deck.json
├── images/        optional
├── media/         optional
└── build/         created by deckforge; safe to delete
```

## The deck

```jsonc
{
  "title": "Shown in the browser tab and the PDF",
  "project": "Shown in each slide's footer (default: the project name in your config)",
  "team": ["Names", "shown on the title slide"],
  "theme": "aurora",          // or { "name": "drafting", "mode": "dark", "accent": "#f59e0b" }
  "reveal": { "transition": "fade" },   // any reveal.js option
  "css": ".headline { letter-spacing: -0.02em }",  // extra CSS for this deck
  "meta": { "rev": "a1b2c3d", "date": "2026-10-22" }, // footer; filled in automatically
  "slides": [ ]
}
```

Only `title` and `slides` are required. `meta.rev` defaults to the current git commit and
`meta.date` to today.

## What every slide accepts

| Field | What it does |
|---|---|
| `layout` | Which layout to use (below). Defaults to `points`. |
| `eyebrow` | A short uppercase label above the headline, such as "The problem". |
| `notes` | Speaker notes. Only you see them, in speaker view (press **S**). |
| `sources` | A list of strings, added to the speaker notes as "Sources: …". |
| `id` | Lets you link to the slide as `#/your-id`. |

Text fields understand a little Markdown: `**bold**`, `*italic*`, `` `code` `` and
`[link text](https://example.com)`.

Slides also accept the animation and reveal.js fields listed in
[themes and motion](themes-and-motion.md).

## Writing good slides

The linter (`deckforge lint`) nudges you toward these habits:

- **Make the headline the point.** "Results doubled after the redesign" tells the audience
  what to think; "Results" doesn't.
- **Keep it short.** About 35 words of body text per slide and five points at most.
- **Caption your visuals.** A diagram or chart should have a caption that says what it shows.

## Layouts

### title

The opening slide.

```json
{ "layout": "title", "kicker": "Design review, March 2026", "title": "One gradebook, everywhere",
  "subtitle": "How we stopped entering grades twice", "people": ["Alex", "Sam"] }
```

`people` defaults to the deck's `team`.

### section

A divider between parts of the talk.

```json
{ "layout": "section", "headline": "Part 2: how it works", "caption": "Ten minutes" }
```

### statement

One big sentence: the problem, the claim, or the closing line.

```json
{ "layout": "statement", "eyebrow": "The problem", "headline": "Instructors enter every grade twice",
  "sub": "Once in the LMS, once in the registrar's spreadsheet." }
```

### points

A short list. Each point is a string, or `{ "text", "sub" }` for a point with a detail line.

```json
{ "layout": "points", "headline": "What changes for instructors",
  "points": ["Enter grades once", { "text": "Fix mistakes in one place", "sub": "The registrar picks up changes overnight" }],
  "caption": "Nothing changes for students" }
```

### split

Points on one side, a visual on the other. `flip: true` puts the visual on the left.

```json
{ "layout": "split", "headline": "Three groups use the same data",
  "points": ["Students", "Instructors", "Admins"],
  "visual": { "mermaid": "flowchart TD\n  DB[(Gradebook)] --> S[Students]\n  DB --> I[Instructors]\n  DB --> A[Admins]" },
  "visualStep": true }
```

`visual` is one of:

| Visual | Example |
|---|---|
| Mermaid diagram | `{ "mermaid": "flowchart LR\n  A --> B" }` |
| PlantUML diagram | `{ "plantuml": "actor User\nUser --> (Log in)" }` |
| Chart | `{ "chart": { … } }` (see [chart](#chart)) |
| Image | `{ "image": "images/screen.png", "alt": "The new grade entry screen" }` |
| Code | `{ "code": "const x = 1;", "lang": "js" }` |

`visualStep: true` makes the visual appear one click after the points.

### diagram

A full-size diagram from [Mermaid](https://mermaid.js.org/intro/) or
[PlantUML](https://plantuml.com) source. Use one or the other.

```json
{ "layout": "diagram", "headline": "Grades flow one way", "draw": true,
  "mermaid": "flowchart LR\n  I[Instructor] -->|grades| G[(Gradebook)] -->|nightly| R[Registrar]",
  "caption": "One source of truth" }
```

- Mermaid renders in the browser and always works offline. It covers flowcharts, sequence,
  class, state, ER and Gantt diagrams, and more.
- PlantUML renders when the deck is built. You don't need `@startuml`. It uses the public
  PlantUML server unless you set `plantuml.jar` in your [config](configuration.md).
- `draw: true` makes the diagram's lines draw themselves in.

Diagrams are styled to match the theme. If a diagram shrinks too much to read, `snap`
warns you. Split it into two slides, or switch the direction (`flowchart TD` vs `LR`).

### chart

```json
{ "layout": "chart", "headline": "Support tickets halved after launch",
  "chart": {
    "type": "bar",
    "labels": ["Jan", "Feb", "Mar", "Apr"],
    "series": [
      { "name": "Tickets", "values": [120, 115, 64, 58] },
      { "name": "Target", "values": [100, 100, 60, 60], "dashed": true }
    ],
    "yLabel": "Tickets per month"
  },
  "caption": "Launch was March 1" }
```

| Chart field | Values |
|---|---|
| `type` | `bar`, `line` or `doughnut` |
| `labels` | the x-axis labels (or slice names for a doughnut) |
| `series` | one or more `{ "name", "values", "dashed"? }`; put the one to notice first |
| `stacked` | `true` stacks bar or line series |
| `horizontal` | `true` turns bars sideways |
| `xLabel`, `yLabel` | axis titles |

Colors come from the theme. Charts animate in each time their slide opens.

### metrics

Two to four big numbers. Values like `14`, `92%`, `$1.2k` or `-3` count up when the slide
opens. Anything else is shown as written.

```json
{ "layout": "metrics", "headline": "The launch landed",
  "metrics": [
    { "value": "92%", "label": "of instructors switched", "delta": "+40%" },
    { "value": "3", "label": "support tickets", "delta": "-57" }
  ] }
```

`delta` shows green when positive and red when it starts with `-`.

### cards

Two to six cards side by side.

```json
{ "layout": "cards", "headline": "Three options, one clear winner",
  "cards": [
    { "kicker": "Option A", "title": "Keep the spreadsheet", "text": "Free, but grades still get entered twice." },
    { "kicker": "Option B", "title": "Buy a product", "text": "$40k a year and a long migration." },
    { "kicker": "Option C", "title": "Sync what we have", "text": "Two weeks of work, no new licences." }
  ] }
```

### board

A status board. Items are strings or `{ "text", "owner", "ref" }`.

```json
{ "layout": "board", "headline": "Gradebook is done; room booking is blocked on IT",
  "done": [{ "text": "Grade entry form", "owner": "Alex", "ref": "#12" }],
  "doing": ["Registrar sync"],
  "blocked": [{ "text": "Room booking API", "owner": "Sam", "ref": "#31" }] }
```

`columns` changes which columns appear and in what order, for example
`["todo", "doing", "done"]`.

### people

What each person did, will do next, and what blocks them. Up to six people.

```json
{ "layout": "people", "headline": "Everyone has a next step; one needs help",
  "people": [
    { "name": "Alex", "done": "Merged the grade form", "next": "Registrar sync" },
    { "name": "Sam", "done": "Room booking UI", "next": "Wire up the API", "blockers": "Waiting on IT for API keys" }
  ] }
```

### timeline

Milestones, each with a `status` of `done`, `doing` or `todo`.

```json
{ "layout": "timeline", "headline": "On track for the April release",
  "items": [
    { "date": "Feb 1", "label": "Requirements", "status": "done" },
    { "date": "Mar 1", "label": "Pilot", "status": "doing" },
    { "date": "Apr 15", "label": "Release", "status": "todo" }
  ] }
```

### table

A small table. About eight rows is the readable limit.

```json
{ "layout": "table", "headline": "Every must-have is a read path",
  "columns": ["ID", "Requirement", "Priority"],
  "rows": [["FR-1", "Students see all due dates in one list", "Must"], ["FR-2", "Instructors enter grades once", "Must"]] }
```

### code

A short snippet, highlighted. `lines` steps through highlighted lines one click at a time.

```json
{ "layout": "code", "headline": "Sync is one query", "lang": "sql", "lines": "1|2-3",
  "code": "SELECT student_id, grade\nFROM gradebook\nWHERE updated_at > :last_sync;" }
```

`"1|2-3"` highlights line 1, then lines 2 to 3 on the next click.

### html

Raw HTML for anything the other layouts can't do. `headline` is optional.

```json
{ "layout": "html", "headline": "Try it live", "html": "<iframe src=\"https://example.com\" style=\"width:100%;height:480px;border:0\"></iframe>" }
```

## Vertical stacks

Wrap slides in `{ "stack": [ … ] }` to put them in a vertical column. The first slide is in
the main path; the rest sit below it (press ↓). See
[themes and motion](themes-and-motion.md#vertical-stacks).

## Templates

`deckforge new` copies one of these:

| Template | Use it for |
|---|---|
| `blank` (default) | Any talk: title, problem, points, closing line |
| `standup` | A team status update: metrics, board, people, the help you need |
| `present` | A system presentation: stakeholders, requirements, use cases, data flow, data model, plan |

The `standup` and `present` templates contain `TODO` placeholders, and `lint` reports each
one until you replace it.
