# Castle

## Goal

A private, game-like system for watching and improving the AI agents I work with. The harness is the castle, agents are knights, good practices are allies, bad practices and attacks are enemies. Built in six steps, each feeding the next. Earlier design mockups (sample data): https://claude.ai/artifact/FCWbXSL3L1bvs7vBwC2dpc. The chosen design is under "Decisions already made".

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
- Logs live in `logs/`. `feedback.jsonl` holds real answers and client code, so git ignores it and it never leaves this machine. `review.jsonl` holds only my labels and notes, so it's committed and pushed to a private GitHub repo as its backup (2026-12-12).
- No new dependencies. Scripts are Node (v24, already installed) using only its built-in modules.
- KISS. A step does not start until the one before meets its "done when".

## Decisions already made (design session, 2026-12-10)

- Feedback comes mainly from mining corrections I already type (2026-12-11). `rate` is a small extra: pass, fail or pass+, never 1 to 10, and a fail needs a reason.
- Session records are kept 90 days (`cleanupPeriodDays: 90`, approved and applied 2026-12-11).
- Ratings are logged silently. Claude never sees them, so it can't patch one answer and apologize. Fixes happen in the weekly review.
- Only the main session gets a level, because it is the only agent whose answers I rate. Helper agents show runs and cost until tests can grade them.
- Weekly-review notes must name the wall (rule group) each fail belongs to. The walls on the scoreboard are built from those names.
- The screens follow the "Tabletop" design (2026-12-11): `~/projects/castle-tabletop-handoff`, with its screens, avatars and build notes. It replaces the earlier mockups linked above.
- The screens are built in Node, not Laravel as the design's build notes suggest (2026-12-11). Castle's code that reads the logs is already Node, so the screens reuse it and nothing new is installed. First a page Castle writes, an HTML file I open. Node's built-in web server comes only once a screen needs buttons.
- `rate` stays after the 25 Dec check, whatever its count (2026-12-12). It is the only way good answers get saved, and S4 needs them to check an AI grader.

## Modules

1. Feedback log (S1): `modules/01-feedback-log.md`. Mines my corrections from session records, plus `rate` for good examples.
2. Weekly review (S2): `modules/02-weekly-review.md`. Checks each mined entry by hand, groups real ones into walls, picks one change and one deletion a week. Claude Code reminds me when it's overdue.
3. Cost and risk log (S3): later
4. Practice tests, the "enemies" (S4): later
5. Scoreboard (S5): later
6. Castle game (S6): later

## Ideas to borrow from One Engine (2026-12-11)

From `~/projects/one-engine-main`, a much bigger tool that runs a team's software building with Claude. Each step's plan picks these up when it starts. Items 1, 2 and 4 were checked against my own session records.

Step 3, the cost and risk log:
1. Count each Claude reply once. Claude Code saves each reply on about 2 lines, so adding up every line makes the cost look 2.6 times higher than it is.
2. Include what helper agents cost. Their records are kept in separate files.
3. Show cost as what the same use would cost if paid per use, with the date the prices were checked.
4. See which skills get used, from records Claude Code already keeps. A skill nobody uses becomes a candidate to remove.
5. Only raise an alarm for clearly risky actions: pushing to main, deleting files, or changing the database.

Step 4, the practice tests:

6. Make tests from my real past complaints. The 31 from the first review are the first set.
7. A mistake seen once stays quiet, a second time it shows up, and a third time it becomes a suggested test I approve.
8. If an AI checks answers, it should be a different model that can only read, assumes "fail" until it finds proof, and shows that proof.
9. Don't call a change better with fewer than 3 tests to compare.
10. After a rule change, ask the questions that got bad answers again, and compare the new answers with the old ones. Ask each one a few times, because the answers change from run to run. This shows within a day whether the change helped.

Steps 5 and 6, the scoreboard and the castle screen:

11. Keep all the screen's wording in one file, so the screen and the terminal always say the same thing.
12. Once the screen has buttons, lock it: only my Mac can open it, it needs a one-time key, and Claude can't press its buttons. Show answers as plain text only.
13. Numbers never replace reading real answers.
14. Mark each weekly change "not proven yet" until asking the old questions again shows it helped.

All steps:

15. Keep one list of every rule, noting whether it ever fired wrongly, and mark each one keep, loosen or drop. That list is what I pick from for "What will you delete?" each week.
16. Castle only suggests. It never stops my work. One Engine's rules stopped honest work every time they went wrong, and never caught anything harmful.

## Later: other people

- Each person gets their own Castle on their own computer. Their chats and notes stay with them.
- The company can share what worked, such as a test or a rule fix that cut complaints. Each person chooses whether to add it. Nobody's chats are ever shared.
- This starts only after step 6 is done and Castle has worked for me.

## Open questions

- S3: can Claude Code's built-in cost report split spend by helper agent?
- S3: do Claude Code's notification and stop events give clean "waiting", "blocked" and "done" signals for the knight poses?
