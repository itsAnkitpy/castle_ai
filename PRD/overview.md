# Castle

## Goal

A private, game-like system for watching and improving the AI agents I work with. The harness is the castle, agents are knights, good practices are allies, bad practices and attacks are enemies. Built in six steps, each feeding the next. Design mockups (sample data): https://claude.ai/artifact/FCWbXSL3L1bvs7vBwC2dpc

## Scope

In:
- My own Claude Code setup, on this machine only.
- Plain files (JSON Lines: one JSON object per line), so the data still works with Codex or a local model.

Out:
- Anything for other users, cloud hosting, accounts.
- Starting agents from the screen. It would make the screen a remote control for agents that write client code.
- Answering permission prompts from the screen. A second place to say yes trains approving without reading.

## Constraints

- Every module follows the building rules in `AGENTS.md`: first principles, research gate, decoration test.
- Logs live in `logs/`, which git ignores. They hold real answers and client code and never leave this machine.
- No new dependencies. Scripts are Node (v24, already installed) using only its built-in modules.
- KISS. A step does not start until the one before meets its "done when".

## Decisions already made (design session, 2026-12-10)

- Feedback comes mainly from mining corrections I already type (2026-12-11). `rate` is a small extra: pass, fail or pass+, never 1 to 10, and a fail needs a reason.
- Session records are kept 90 days (`cleanupPeriodDays: 90`, approved and applied 2026-12-11).
- Ratings are logged silently. Claude never sees them, so it can't patch one answer and apologize. Fixes happen in the weekly review.
- Only the main session gets a level, because it is the only agent whose answers I rate. Helper agents show runs and cost until tests can grade them.
- Weekly-review notes must name the wall (rule group) each fail belongs to. The walls on the scoreboard are built from those names.

## Modules

1. Feedback log (S1): `modules/01-feedback-log.md`. Mines my corrections from session records, plus `rate` for good examples.
2. Weekly review (S2): `modules/02-weekly-review.md`. Checks each mined entry by hand, groups real ones into walls, picks one change and one deletion a week. Claude Code reminds me when it's overdue.
3. Cost and risk log (S3): later
4. Practice tests, the "enemies" (S4): later
5. Scoreboard (S5): later
6. Castle game (S6): later

## Open questions

- S3: can Claude Code's built-in cost report split spend by helper agent?
- S3: do Claude Code's notification and stop events give clean "waiting", "blocked" and "done" signals for the knight poses?
