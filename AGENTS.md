# Castle — building rules

These apply to every change in this repo, by any person or AI tool.

## First principles, before anything is added

Every module's PRD answers these in a "First principles" section, before "Research". A question without an answer stops the work.

1. **Need.** What fails today without it? Name a real case, not a possible one.
2. **Have.** What already covers part of it? Check in this order: this repo, the harness (`~/.claude`, skills, hooks), Claude Code's built-in features, Node's built-in modules. Reuse beats building.
3. **Best practice.** What do engineers who ship this at scale do? This is the research gate in `~/Documents/KB/reference/prd-convention.md`. Take the idea and skip the heavy tooling.
4. **Why add.** What will we be able to see afterwards that we can't see now? A number, a behaviour, or a decision we can finally make. If nothing visible changes, don't add it.
5. **How.** The smallest version that proves the point. One script before a service, one file before a folder.
6. **Proof.** How we'll know it works as intended: one runnable check plus one real use. A check tests real behaviour, not a value we invented (mistakes-kb, 2026-09-21).
7. **Decoration test.** Set a date and a bar for "is it actually used?" If nothing reads it or nobody uses it by then, remove it. A rule, log, screen element or ally that nothing acts on is decoration.

## Standing rules

- **Removing is building.** Every weekly review asks what to delete, not only what to add. Rules that only pile up make agents worse.
- **Real numbers only.** Every number on a screen traces to a real log line. Invented numbers appear only in mockups marked "Sample data".
