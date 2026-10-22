---
description: Build a standup deck from repo activity since the last standup
argument-hint: "[since YYYY-MM-DD] [extra notes]"
---

Use the deckforge skill to build a **standup** deck.

Inputs from the user: $ARGUMENTS

Steps: `deckforge collect` (with `--since` if a date was given), deck-analyst writes the
brief, you write `decks/<today>-standup/deck.json` following the standup arc, then
`deckforge check` and one or two deck-critic rounds. Finish with the path, any unsourced
claims, and a reminder to run `deckforge mark` after the standup.
