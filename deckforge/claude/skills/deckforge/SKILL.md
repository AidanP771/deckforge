---
name: deckforge
description: Build eye-catching, accurate slide decks (Reveal.js) from a project repo and its references using the deckforge CLI. Use this whenever the user wants slides, a deck, a presentation, a standup update, a sprint review, a demo deck, or a systems analysis and design presentation (use cases, DFDs, ERDs, sequence diagrams, requirements, feasibility, Gantt), even if they only say "make slides for this" or "prep my standup".
---

# deckforge

Decks are data. You write `decks/<name>/deck.json`; the `deckforge` CLI renders it to an
offline Reveal.js deck, lints it, and screenshots it. You never hand-write HTML slides.

The pipeline has four stages. Each one writes a file the next one reads, so facts,
story and visuals stay separate and every claim can be traced to a source.

```
collect ─► brief.md ─► deck.json ─► build + lint + snap ─► fixes (max 2 rounds)
(analyst)   (facts)     (story)       (critic)
```

## Before starting

1. Run `deckforge help` to confirm the CLI is installed. If it is missing, tell the user to
   run `npm i -g <path to the deckforge folder>` (or `npm link` inside it).
2. If there is no `.deckforge/config.json` in the repo, run `deckforge init` and ask the
   user for team names (once), then fill `team` and `docs` in the config.
3. Decide the deck type: `standup` (short, incremental, since last standup) or
   `present` (narrative, audience-facing). If unclear, ask one question.

## Stage 1: facts (delegate to the `deck-analyst` subagent)

Run `deckforge collect` (add `--since YYYY-MM-DD` if the user names a window), then hand
off to the **deck-analyst** subagent. It reads `.deckforge/context/latest.json` plus the
docs it lists, and writes `decks/<name>/brief.md`: a list of facts, each with a source
(commit sha, PR/issue number, file path). Using a subagent keeps the raw git log and docs
out of your context.

If the user gave references (PDFs, notes, a rubric, an assignment spec), pass their paths
to the analyst too. A rubric is the most important reference for a graded presentation:
the deck must visibly hit every rubric item.

## Stage 2: story (you)

Run `deckforge new <name> --type standup|present` for a skeleton, then rewrite it from the
brief. Read `references/story-standup.md` or `references/story-sad.md` for the arc, and
`references/spec.md` for every layout and field.

Writing rules, which are what make slides good rather than merely pretty:
- **Headlines are claims, not topics.** "Grades flow to the registrar without re-entry",
  not "Data flow". A reader skimming only headlines should get the whole argument.
- **One idea per slide.** If you need "and" in the headline, it is two slides.
- **Show, then say.** Prefer a diagram, chart, metric or board over bullets. Bullets are
  the fallback, max 5, short.
- **Every content slide cites `sources`** from the brief. Never invent numbers; if the brief
  lacks a number, leave it out or ask.
- **Captions state the takeaway** of a diagram or chart, not a description of it.
- **Notes carry the talk track**: what to say, so the slide can stay sparse.
- Follow `config.style` (word limits, and `banEmDash`: use commas, colons or periods).

Diagram choice for SA&D: use case → `plantuml` (Mermaid cannot draw proper UML use cases);
DFD → mermaid `flowchart LR` with circles `((1.0 Process))` for processes and
`[(D1 Store)]` for stores; ERD → mermaid `erDiagram`; sequence → mermaid `sequenceDiagram`;
state → `stateDiagram-v2`; class → `classDiagram`; schedule → `timeline` layout or mermaid
`gantt`. Keep a diagram under about 12 nodes; split larger ones (context diagram, then level 0).
Mermaid `erDiagram` does not support a `direction` line in this version.

Motion: the deck is real reveal.js, so plan motion as part of the story, not decoration.
The theme already gives every slide a transition and a short entrance; add the rest on
purpose (fields in `references/spec.md`, "Motion and reveal.js features"):
- **Build when order matters.** `steps` on a list, board, cards or table the presenter talks
  through one item at a time. Leave it off when the audience needs the whole picture at once.
- **Morph to connect two slides.** `autoAnimate` on a pair: a statement that becomes the
  headline of the detail slide, or the same items rearranged (give them matching `id`s).
- **Draw diagrams in.** `draw: true` on DFDs, ERDs and flows, so edges appear after the boxes.
- **Walk through code.** `lines: "1|2-3|4"` instead of one wall of code.
- **Emphasise rarely.** One or two `transition: "zoom"` slides, a `background` on the close,
  `particles: 1` on the title and close. Lint warns if more than a third of slides change
  their transition or most slides build step by step.
- **Backup slides** after the close get `visibility: "uncounted"`.

## Stage 3: build and critique (delegate to `deck-critic`)

Run `deckforge check <name>` (build + lint + snap). Then hand off to the **deck-critic**
subagent, which views the screenshots in `decks/<name>/build/snaps/` and `report.json`, and
returns a prioritized list of fixes. Screenshots show each slide's final state (all steps
shown, no transitions), so the critic judges layout; it judges motion from `deck.json`.
Apply the fixes to `deck.json` and run `check` again.
Stop after two rounds, or when lint has no errors and the critic has no high-priority items.

If `snap` reports Playwright or Chrome missing, continue with lint only and tell the user
how to enable screenshots (`npx playwright install chromium`, or `DECKFORGE_CHROME=<path>`).

## Stage 4: hand off

Tell the user the path to `build/index.html`, that `deckforge serve` presents it
(S opens speaker notes, Esc shows the overview, `?print-pdf` then print gives a PDF), and list any claims you could
not source. For standups, after the user confirms the standup happened, run `deckforge mark`
so the next one starts from here.

## Programmatic decks

Because a deck is JSON, scripts can generate slides too (e.g. a board slide per milestone
from `gh issue list`). Prefer writing a small script in `.deckforge/scripts/` over hand-
building repetitive slides, and merge its output into `deck.json`.
