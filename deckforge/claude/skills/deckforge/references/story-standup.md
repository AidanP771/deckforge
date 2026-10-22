# Standup arc (4 to 6 slides, 3 to 5 minutes)

Audience: the team and maybe an instructor. Goal: surface progress and unblock people fast.

1. `title`: headline is the sprint status as one claim ("Sprint 2 is on track; one blocker").
   Kicker: sprint name and date range. Subtitle: sprint goal.
2. `metrics`: 2 to 4 numbers from the brief since last standup: issues closed, PRs merged,
   blocked count, maybe commits. Use `delta` versus last sprint only if the brief has it.
3. `board`: done / doing / blocked from issues and PRs. Group small items. Blocked items
   need an owner.
4. `people` (optional if the board already shows owners): did / next / blocked by, one line each.
5. `chart` (optional): burndown from milestone open/closed counts, if the brief has them.
6. `points` or `statement`: the decisions or help needed today. If nothing is needed, say
   so in the headline and keep the slide.

Rules: incremental only (since last mark). No architecture explanations. Every board item
links to an issue or PR in `ref`.

Motion for standups: keep it light so the meeting stays fast. Metrics count up on their own.
Use `steps` on the board only if the team talks through it column by column; otherwise none.
