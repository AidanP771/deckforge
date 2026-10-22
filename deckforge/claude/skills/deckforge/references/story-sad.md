# Systems analysis and design presentation arc (10 to 16 slides)

Audience: instructor and classmates, often grading against a rubric. Goal: show that the
team understood the problem, analysed it with the right models, and designed a credible
system. Get the rubric from the user if one exists and map each item to a slide.

Act 1, why (2 to 3 slides)
1. `title`: system name plus what it does for whom, as a claim.
2. `statement`: the problem in one sentence the room will remember, ideally with a number
   from the brief (time lost, systems used, error rate).
3. `split` or `table`: organization context and stakeholders, with what each needs.

Act 2, analysis (4 to 6 slides)
4. `table`: key functional and non-functional requirements (IDs, priority). Max 8 rows;
   the headline says what pattern the requirements show.
5. `diagram` (plantuml): use case diagram. Caption names the most important use case.
6. `diagram` (mermaid flowchart): context diagram, then level 0 DFD on its own slide.
7. `diagram` (mermaid erDiagram): data model.
8. `diagram` (sequenceDiagram) for the single most important flow.
9. `table` or `metrics`: feasibility (technical, operational, economic, schedule) if required.

Act 3, design and delivery (3 to 5 slides)
10. `split` with a diagram or screenshot: architecture or UI mockup.
11. `timeline` or mermaid `gantt`: plan, with Agile sprints if the team uses them.
12. `board` or `metrics`: evidence of process (issues closed, PRs, sprint velocity) from GitHub.
13. `points`: risks and mitigations, or what changed after feedback.
14. `statement`: the one thing to remember. Not "Questions?"; put that in notes.

Rules: every model on a slide must match the team's actual docs (cite the file). Use the
course's notation terms (actor, process, data store, external entity, cardinality). One
model per slide; split big models rather than shrinking them.

Motion for this arc: slide 2 and the slide after it are a natural `autoAnimate` pair (the
problem statement becomes the headline of the detail). Build the stakeholder list and the
risks with `steps`. Give DFDs and the ERD `draw: true`, and the data model `transition: "zoom"`
if you want one emphasis moment. Close with `particles: 1` and a `background` gradient.
Put backup slides (assumptions, extra models) after the close with `visibility: "uncounted"`.
