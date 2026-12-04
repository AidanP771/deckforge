# Themes and motion

## Themes

| Theme | Look | Good for |
|---|---|---|
| `aurora` (default) | Dark stage with an indigo-to-pink glow, glass cards, a particle background that reacts to the mouse, short staggered entrances | Talks, demos, anything on a projector |
| `drafting` | Light and quiet; each slide looks like a sheet from a drawing set, with a title block showing project, sheet number, revision and date | Reviews, handouts, printing |

![The same two slides in aurora and drafting](images/themes.png)

Set the theme for every deck in a project in `.deckforge/config.json`:

```json
{ "theme": { "name": "drafting" } }
```

Or for one deck in its `deck.json`:

```json
{ "theme": "drafting" }
{ "theme": { "name": "aurora", "mode": "light", "accent": "#f59e0b" } }
```

- `mode` is `dark` or `light`.
- `accent` is any CSS color, and replaces the theme's highlight color.

Run `deckforge themes` to list them.

### Your own CSS

Add CSS to a single deck with `css`:

```json
{ "css": ".headline { letter-spacing: -0.02em } .layout-statement .statement { font-size: 72px }" }
```

Every slide has the class `layout-<name>`, and you can add your own with `"class"` on a
slide. Theme colors are CSS variables (`--ink`, `--paper`, `--panel`, `--accent`, and
others), so `":root { --accent: hotpink }"` works too.

## Motion

Everything in this section maps onto a reveal.js feature, so it behaves the way the
[reveal.js docs](https://revealjs.com) describe. Use it sparingly. One transition for the
whole deck and steps where order matters will feel calmer than motion on every slide, and
`lint` warns when a deck overdoes it.

### Steps: reveal items one click at a time

```json
{ "layout": "points", "headline": "Three reasons", "steps": true, "points": ["Faster", "Cheaper", "Approved"] }
```

![A cards slide with "steps": "pop", one card per click](images/steps.png)

`steps` works on `points`, `split`, `metrics`, `cards`, `board`, `people`, `timeline` and
`table`. `true` uses a gentle fade-up; you can also name a style:

`fade-up`, `fade-in`, `fade-down`, `fade-left`, `fade-right`, `slide-in`, `pop`, `grow`,
`shrink`, `strike`, `semi-fade-out`, `fade-in-then-semi-out`, `fade-in-then-out`,
`current-visible`, `highlight-red`, `highlight-green`, `highlight-blue`, and
`highlight-current-red`, `-green`, `-blue`.

Individual items can override the slide:

| Item field | Effect |
|---|---|
| `"step": "pop"` | This item uses a different style |
| `"step": false` | This item is visible from the start |
| `"stepIndex": 2` | Items with the same number appear on the same click |

```json
{ "layout": "cards", "headline": "Before and after", "steps": true, "cards": [
  { "title": "Before", "text": "Two systems", "step": false },
  { "title": "After", "text": "One system", "step": "pop" } ] }
```

`stepStyle` changes what `true` means for one slide. On a split slide, `"visualStep": true`
shows the visual one click after the points.

### Auto-animate

Give two slides in a row `"autoAnimate": true` and reveal.js moves anything they share from
one to the other. Headlines and eyebrows match automatically. Give items the same `id` to
match them too.

```json
{ "layout": "statement", "autoAnimate": true, "eyebrow": "The problem", "headline": "Grades get entered twice" },
{ "layout": "cards", "autoAnimate": true, "eyebrow": "The problem", "headline": "Grades get entered twice",
  "steps": true, "cards": [{ "title": "The LMS" }, { "title": "The registrar's spreadsheet" }] }
```

The big statement shrinks into the headline of the next slide, then the cards appear. To pair
specific slides inside a longer run, use the same string on both (`"autoAnimate": "problem"`).
`"autoAnimateRestart": true` breaks a chain.

### Drawing diagrams in

`"draw": true` on a `diagram` or `split` slide makes the diagram's lines draw themselves after
it appears.

### Code walkthroughs

`"lines": "1|2-3|5"` on a `code` slide highlights line 1, then 2 to 3, then 5, one click at
a time.

### Transitions

The theme picks a transition for the whole deck (`slide` for aurora, `fade` for drafting).
Change it for every slide:

```json
{ "reveal": { "transition": "fade" } }
```

Or for one slide with `"transition"`: `none`, `fade`, `slide`, `convex`, `concave`, `zoom`,
or a combination such as `"zoom-in fade-out"`. `"transitionSpeed"` is `default`, `fast` or
`slow`.

### Backgrounds

```json
{ "layout": "statement", "headline": "Here's what it looks like", "background": "images/hero.jpg" }
```

`background` can be:

- a color: `"#0b1020"`
- a CSS gradient: `"linear-gradient(135deg, #1e1b4b, #831843)"`
- an image: `"images/photo.jpg"`
- a video: `"media/clip.mp4"`
- an object, for full control:
  `{ "image": "images/map.png", "size": "contain", "position": "center", "opacity": 0.4 }`

An embedded web page that fills the slide, which the audience can click into:

```json
{ "layout": "html", "background": { "iframe": "media/prototype.html", "interactive": true } }
```

### Particles (aurora)

`"particles"` sets the strength of the aurora particle background for one slide, from `0`
to `1`. The default is `0.3`. Try `1` on the title and closing slides.

## Vertical stacks

Put optional detail below a slide. The right arrow skips it, and you press ↓ only if
someone asks.

```json
"slides": [
  { "layout": "statement", "headline": "Our architecture is three services" },
  { "stack": [
    { "layout": "diagram", "headline": "The three services", "mermaid": "flowchart LR\n  A --> B --> C", "caption": "Each owns its data" },
    { "layout": "table", "headline": "Who owns what", "columns": ["Service", "Team"], "rows": [["A", "Web"], ["B", "Data"], ["C", "Platform"]] }
  ] }
]
```

Keep your main story on the top row.

## Embedding a deck in a slide

You can show one deck inside another: a live demo of an earlier talk, or the same content in
two themes. Build the inner deck, copy its `build/` folder into the outer deck's `media/`
folder, and point an iframe at it:

```bash
deckforge build demo-talk
cp -r decks/demo-talk/build decks/my-talk/media/demo-talk
```

```json
{ "layout": "html", "headline": "Here's the talk from last month",
  "html": "<iframe src=\"media/demo-talk/index.html?embed\" style=\"width:100%;height:100%;border:0\"></iframe>" }
```

- **Next and previous step through the embedded deck first.** The arrow keys, Page Up and
  Page Down, Space, and presentation clickers move through every slide and step of the
  embedded deck, then carry on with yours when it reaches its end. Going backwards works
  the same way.
- **Clicking into it is safe.** If you click inside the embedded deck, its keys work
  directly, and at either end control passes back to the outer deck, so a clicker never
  gets stuck.
- **`?embed`** hides the embedded deck's own arrows, progress bar and slide number.

This works for any DeckForge deck served from the same place as yours (anything under
`media/` is).

## Backup and hidden slides

| Field | Effect |
|---|---|
| `"visibility": "uncounted"` | A backup slide after your close; not counted in slide numbers |
| `"visibility": "hidden"` | Left out of the presentation entirely, but kept in the file |

## Other per-slide options

| Field | Effect |
|---|---|
| `autoSlide` | Move on automatically after this many milliseconds |
| `state` | Adds a class to the page while the slide is shown, for use in your `css` |
| `class` | Extra CSS class on the slide |

## Any other reveal.js option

`reveal` in `deck.json` (or in your config) is passed straight to `Reveal.initialize`. Some
useful ones:

```json
{ "reveal": { "slideNumber": "c", "controls": false, "progress": false, "loop": true, "autoSlide": 5000 } }
```

See the [reveal.js config reference](https://revealjs.com/config/) for the full list.
