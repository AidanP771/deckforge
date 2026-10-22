---
description: Build a presentation deck (e.g. systems analysis and design) from the repo and references
argument-hint: "<deck-name> [reference paths, rubric, audience, time limit]"
---

Use the deckforge skill to build a **present** deck.

Inputs from the user: $ARGUMENTS

If no time limit or rubric was given, ask once (one question) before writing slides,
since both change the slide count and content. Then: `deckforge collect`, deck-analyst
brief (pass reference paths), write the deck following the SA&D arc when the subject is
systems analysis and design, `deckforge check`, up to two deck-critic rounds, and report
the path plus any rubric items without evidence.
