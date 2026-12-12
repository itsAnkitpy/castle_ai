# Module 02 — Weekly review (S2)

## What it does

Once a week I go through the new entries in `logs/feedback.jsonl`. I mark each one real or a false alarm, put each real one under a wall (a group of rules, such as "plain language"), and decide one rule to change and one to delete. It has three parts:

1. **Reminder (built first).** When I open a new Claude Code session and no review has happened in 7 days, a line at the top says so. Claude Code nags me, so I don't have to remember dates.
2. **`node bin/review.mjs`.** Runs mining, then shows each unchecked entry one at a time, one key per decision. Answers go to `logs/review.jsonl`. It ends with a summary and two questions: what will I change, and what will I delete.
3. **The fix.** Done with Claude in a normal session, using the summary. No code.

## First principles

1. **Need.**
   - The log holds 44 entries and nobody has checked them. Some are already false alarms: "yes, add reframe" was me approving a phrase during the S1 build. "Now i want your help with updating this task excel sheet… more simplified" and "draft the note in the most simplest language… won't understand full blown tech jargon" asked for plain words up front, so they don't correct anything. Without a check, the scoreboard (S5) would count them as failures.
   - The overview says fixes happen in the weekly review, and `AGENTS.md` says every review asks what to delete. With no review, no fix has a place to happen.
   - S1's two-week check on 25 December needs two numbers: real `rate` uses and new mined entries. Both rated entries so far are test ratings from the live check. Nothing computes either number.
   - I'll forget the dates when I'm busy (said 2026-12-11).
2. **Have.** Checked 2026-12-11:
   - **`logs/feedback.jsonl`** gives every entry an `id`, which S1 added so S2 notes can point at entries.
   - **My corrections are already notes** in my own words on what went wrong. That is the first step of error analysis (see Research), so the review only adds the wall.
   - **`bin/mine.mjs`** already prints new entries per project and phrase. The review runs it first and doesn't repeat it.
   - **Claude Code's SessionStart hook** runs a script when a session starts. Per https://code.claude.com/docs/en/hooks, a `systemMessage` field is "shown to the user" and plain output is added to Claude's context. The docs don't say whether `systemMessage` shows at session start, so step 1 tests it.
   - **mistakes-logger** stays as it is. It records rules Claude broke, at the moment I correct it. The review records which entries were real and their wall. When a fix changes a rule, the change lands in the rule file and mistakes-kb, as now.
   - **Node built-ins:** `readline` for one-key answers in the terminal.
3. **Best practice.** See Research.
4. **Why add.** After the first review we'll see:
   - how many of the 44 entries are real;
   - the walls with their counts, where the biggest is the first thing to fix;
   - which phrases cause false alarms, so they can be dropped;
   - the two numbers for the 25 December check.

   After a few weeks we'll see whether a wall shrinks after its fix. That's the first time a rule change can be judged by numbers instead of by feel.
5. **How.** One hook script (about 15 lines), one review script (about 60), one new log file and one settings entry. No server, screen or database.
6. **Proof.** `node --test` extended to both scripts, a live check of the reminder, and the first real review over the backlog.
7. **Decoration test,** on 8 January 2027, after four expected reviews (18 Dec, 25 Dec, 1 Jan, 8 Jan):
   - Fewer than 3 reviews done, or no chosen change actually made → the review isn't being used. Cut it down before S3.
   - The reminder showed 3 weeks running with no review → it isn't working. Rethink the review rather than keep a nag I ignore.

## Research

Taken:
- **Error analysis in two steps.** First, notes on what went wrong in each example. Second, group similar failures into categories, which is "the most important step" ([Hamel Husain, evals FAQ](https://hamel.dev/blog/posts/evals-faq/)). My corrections are the notes, and walls are the groups.
- **One person labels.** "Appointing a single domain expert as a 'benevolent dictator' is the most effective approach" ([Hamel Husain](https://hamel.dev/blog/posts/evals-faq/how-many-people-should-annotate-my-llm-outputs.html)). That's me.
- **Groups come from the data, not a list written up front.** "Writing a rubric before you review examples can get in the way" ([Hamel Husain](https://hamel.dev/blog/posts/evals-faq/)). Criteria drift: "grading outputs helps users define criteria" ([Shankar et al., 2024](https://arxiv.org/abs/2404.12272)). So the review starts with no walls, and I name them as I go.
- **Weekly while the system is new.** "New systems need weekly analysis until failure patterns stabilize", and "review 10-20 traces weekly" ([Hamel Husain](https://hamel.dev/blog/posts/evals-faq/how-often-should-i-re-run-error-analysis-on-my-production-system.html)). Mining found 42 in 30 days, about 10 a week.
- **The first pass is by hand, over at least 30 examples** ("annotate at least the first 30 yourself"). The backlog of 44 covers it.

Skipped:
- **100+ examples per review on a 2–4 week cycle** (same page). At about 10 a week, that means one review every 10 weeks.
- **Measuring agreement between labelers** (Cohen's Kappa). There's one labeler.
- **AI help with grouping**, which Hamel allows. Wall names should be in my words. I can still ask Claude any time, with no code.

Against this plan: Hamel's numbers come from products with many users. At about 10 entries a week, a wall's weekly count is noisy. A drop from 3 to 1 means little, so the summary always shows all-time counts next to the week's.

## Plan

1. **Reminder: `hooks/remind.mjs`** on SessionStart, matcher `startup` only, so resume, clear and compact don't repeat it.
   - Reads `logs/review.jsonl`. If the last `week` line is more than 7 days old, or there is none and it's 18 December or later (the first review's date, step 7), it shows the line below. Before 18 December it stays quiet, so it doesn't nag before the review script exists. `Weekly review due (last: 9 days ago | none yet). In a terminal: node ~/projects/castle/bin/review.mjs`.
   - From 2026-12-25 until a review on or after that date, it adds: `S1 two-week check due: the review summary shows the numbers.` The date is hard-coded. Delete the line after that review.
   - **Test this first:** output `{"systemMessage": …}` and check that it shows when a session starts. If it doesn't, print plain text instead. Claude Code adds that to Claude's context and Claude mentions it. That's weaker, because it depends on Claude and costs a little context in every overdue session.
   - Result 2026-12-11, Claude Code 2.1.345: `CASTLE_NOW=2026-12-26 claude` showed both lines at the top, under "SessionStart:startup says:". `systemMessage` works at session start, so no fallback is needed.
   - Any error → no output, exit 0. A broken reminder must never stop a session.
   - Registered in `~/.claude/settings.json` under `SessionStart` with a 5-second timeout. Needs my OK.
2. **`bin/review.mjs`**, run as `node bin/review.mjs` in a terminal. It waits for keys, so it can't run inside a Claude reply.
   - Runs mining first and prints its summary.
   - Shows each entry that isn't in `review.jsonl` yet, oldest first: date, project, source, verdict, reason, my correction or the rate reason (first 800 characters, since a correction can hold a pasted log), my prompt (first 300) and the answer (first 800). Anything cut says how many characters are left.
   - Asks: `y` real, `n` false alarm or test rating, `s` skip for now, `q` stop. Progress is kept.
   - On `y`, it asks for the wall. Existing walls are listed by number, biggest first. I type a number or a new name.
   - Each answer is saved the moment I give it.
   - After the last entry, it prints the summary and asks the two questions. Skipped entries show again next time. Then it saves a `week` line, even if both answers are blank, because that line tells the reminder the review is done.
   - On `q`, no `week` line is saved, so the reminder keeps showing.
3. **The review log, `logs/review.jsonl`.** Unlike the feedback log, it holds no client code, so git tracks it and the private GitHub repo is its backup. Commit it after each review. One line per answer:
   ```json
   {"kind":"label","id":"<feedback entry id>","at":"<iso time>","real":true,"wall":"plain language"}
   {"kind":"week","at":"<iso time>","change":"<what I'll change, or empty>","delete":"<what I'll delete, or empty>"}
   ```
   - `id` points at the feedback entry. `feedback.jsonl` is never edited.
   - `wall` is null when `real` is false.
   - The file path sits next to the feedback log, so tests that set `CASTLE_LOG` keep both logs in their scratch folder.
4. **The summary.** Every number comes from a log line:
   - this review: entries checked, real, false alarms;
   - walls: real entries this review and all time, biggest first;
   - phrases: for each mining phrase, real versus false alarm, all time;
   - `rate`: real uses, all time;
   - mining: new entries from 12 December on. The first run on 2026-12-11 covered everything before that.

   The last two are what the 25 December check reads.
5. **The fix (no code).** With the summary in front of me, I open Claude where the rule lives and make the change. Most fixes land in `~/.claude/output-styles/ste.md` or a CLAUDE.md. The `week` line records what I chose.
6. **Tests** in `test/castle.test.mjs`:
   - reminder, with the date set through `CASTLE_NOW`: quiet on 17 December, "none yet" from 18 December, quiet 6 days after a review, due after 7, the two-week line from 25 December until a review on or after it, and a broken or unreadable review log never stops a session;
   - review: keys fed through stdin (one `y` with a new wall, one `n`, then the two answers) → `review.jsonl` holds 2 labels and 1 `week` line, and the summary's counts match the fake log;
   - a second run shows no entries and asks only the two questions.
7. **First real review:** the 44-entry backlog, on or before 18 December.

## Alternate choices

- **Claude runs the review in chat** (shows entries, saves my answers) → rejected. The labels are the one thing that must be mine, not Claude grading its own answers. Long answers in chat are the overload I keep correcting (mistakes-kb, plain-language entry). It also costs tokens every week.
- **A markdown checklist I tick** → rejected. It's two steps (make the file, read it back), and reading ticks back is fragile.
- **Adding real/wall to `feedback.jsonl`** → rejected. That file is the raw record, and S1 decided walls live in S2's own notes.
- **A fixed list of walls up front** → rejected. See criteria drift under Research.
- **A phone or calendar reminder** → a stopgap until step 1 works. It fires once and gets swiped away on a busy day.
- **A background job that runs mining weekly** → rejected. Skipping a week loses nothing (records are kept 90 days, and mining never adds duplicates), and mining alone changes nothing.
- **Cloud scheduled tasks** → rejected. Logs never leave this machine (overview, Constraints).
- **The reminder inside the `rate` hook, on every message** → rejected. It would be noise on every message and mix two jobs in one script.
- **Finding corrections mining missed** (label a sample of unmatched messages) → not yet. The 25 December check decides whether the phrase list needs widening, and this comes with that.
- **Renaming or merging walls** → not yet. Add it when a name stops fitting.
- **Monthly reviews** → later, once three reviews in a row add no new wall (Hamel: weekly until patterns stabilize).
- **A review screen in the browser** → S5/S6.

## Execution — skills/tools

- Build: core agent + karpathy-guidelines.
- Check: `node --test`, the reminder live check, then the first real review.
- Review: code-review / simplify, plus my Codex pass.

## Done when

- `node --test` passes.
- Live: a new session with no review shows the reminder, and after a review it doesn't.
- The first review covers the whole backlog, prints the summary and saves a `week` line.
- The summary gives the `rate` and mining numbers for the 25 December check.
- Research after-check:
  - Robust: a broken line in either log is skipped, and a broken reminder never stops a session.
  - Flexible: walls, the summary and the review log format each live in one place.
  - Adaptable: plain JSON Lines, and the review script needs no AI.

## Risks

- **Small numbers.** About 10 entries a week, so judge a fix over several weeks, not one.
- **Backlog fatigue.** 44 entries in the first sitting. `q` keeps progress, so it can span days.
- **Wall names drift as I review.** Early labels may use names I later drop. Renaming isn't built. Add it if this hurts.
- **The reminder only shows in a new Claude Code session.** A week without opening one gets no reminder.
- **Answers are cut at 800 characters.** If the problem is past the cut, I judge from my correction, which says what was wrong.

## Deviation (if any)

None.
