# deck.json reference

```jsonc
{
  "title": "Deck title (browser tab)",
  "project": "Shown in the title block; defaults to config.project",
  "type": "standup | present",
  "meta": { "rev": "git sha (auto)", "date": "YYYY-MM-DD (auto)" },
  "team": ["Names", "shown on the title slide"],
  "theme": { "mode": "light | dark", "accent": "#hex" },
  "css": "optional extra CSS",
  "slides": [ /* see layouts */ ]
}
```

Every slide accepts: `layout`, `id`, `notes` (speaker notes), `sources` (array of strings,
appended to notes). Text fields accept inline markdown: `**bold**`, `*em*`, `` `code` ``, `[t](url)`.

| layout | fields | use for |
|---|---|---|
| `title` | `kicker`, `title`, `subtitle`, `people?` | opening |
| `section` | `headline`, `caption?` | divider between acts |
| `statement` | `headline`, `sub?` | the problem, the big claim, the close |
| `points` | `headline`, `points[]` (string or `{text, sub}`), `caption?` | fallback; max 5 |
| `split` | `headline`, `points[]`, `visual`, `flip?` | explanation beside a diagram/chart/image |
| `diagram` | `headline`, `mermaid` or `plantuml`, `caption` | UML, DFD, ERD, sequence, state |
| `chart` | `headline`, `chart`, `caption` | trends, comparisons |
| `metrics` | `headline`, `metrics[]` `{value, label, delta?}` (2 to 4) | sprint numbers |
| `board` | `headline`, `done[]`, `doing[]`, `blocked[]` items `{text, owner?, ref?}`, `columns?` | standup status |
| `people` | `headline`, `people[]` `{name, done?, next?, blockers?}` (max 6) | standup round |
| `timeline` | `headline`, `items[]` `{date, label, status: done/doing/todo}` | milestones, plan |
| `table` | `headline`, `columns[]`, `rows[][]` (max 8 rows) | requirements, feasibility |
| `code` | `headline`, `code`, `lang`, `caption?` | short snippets (under 12 lines) |
| `html` | `headline?`, `html` | escape hatch; avoid |

`visual` (for `split`) is one of: `{ "mermaid": "..." }`, `{ "plantuml": "..." }`,
`{ "chart": {...} }`, `{ "image": "images/x.png", "alt": "..." }`, `{ "code": "...", "lang": "ts" }`.
Images go in `decks/<name>/images/`.

`chart`: `{ "type": "bar|line|doughnut", "labels": [], "series": [{ "name", "values": [], "dashed?" }],
"stacked?", "horizontal?", "xLabel?", "yLabel?" }`. Colors come from the theme; first series is ink,
second is the accent. Put the series you want noticed first or second.

PlantUML: write the body only (no `@startuml` needed). Renders at build time via
`config.plantuml.jar` (offline, needs Java) or the PlantUML server.
