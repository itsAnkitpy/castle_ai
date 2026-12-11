# Module 01 — Feedback log (S1)

## What it does

Collects real examples of my answers that failed, and ones worth copying, into one file: `logs/feedback.jsonl`. It has two sources:

1. **Mining (main source).** `bin/mine.mjs` reads Claude Code's session records. It saves every answer I corrected, together with my correction. The first run covers the 30 days already on disk. After that it runs at each weekly review.
2. **`rate` (small extra).** Covers what mining can't see:
   - `rate pass+` marks an answer worth copying. I never correct a good answer, so mining never finds these.
   - `rate fail <reason>` marks a bad answer I didn't bother to correct.

   A hook catches the message before it reaches Claude, so Claude never sees it.

Supporting change: session records are kept 90 days instead of 30 (`cleanupPeriodDays: 90` in `~/.claude/settings.json`, approved and applied 2026-12-11). That leaves room to mine again once the matching improves.

## First principles

1. **Need.** Nothing records which answers were good or bad. mistakes-kb only captures the corrections Claude logs. Session records older than 30 days were being deleted without a message, so feedback was lost every day.
2. **Have.** Scanned 2026-12-11:
   - **Session records** already hold about 40 real corrections. 73 of my 1,076 messages matched correction phrases. In a random 20, 11 were real corrections, 5 were messages Claude Code inserts itself, and 4 were about other things. Mining reuses these instead of waiting for a new habit.
   - **Hooks:** built in, used to catch `rate`.
   - **mistakes-logger:** stays as it is. It records rules, not examples.
   - **STE aliases** (`scr`, `eli`, `foc`, `ref`): used 0 times in 1,076 messages, so they're not a signal source.
3. **Best practice.** See Research.
4. **Why add.** On day one we'll see real fail examples, their reasons and the top complaint. From the sample it's jargon, 9 of 11. After two weeks we'll see the trend. S2 needs both.
5. **How.** Two small Node scripts, one hook entry and one setting. No server, screen or database.
6. **Proof.**
   - `node --test`, using test records copied from the real record shape.
   - A precision check after the first run: read 20 mined entries, and at least 14 must be real corrections of the answer before them.
7. **Decoration test,** two weeks after go-live:
   - `rate` used fewer than 10 times while mining keeps producing → delete `rate` and its hook.
   - Mining finds fewer than 10 new entries → the phrase list is too narrow, so widen it before S2.

## Research

Taken:
- **Mine real session records for failures before asking for new labels.** Error analysis starts from real traces. Recent harness-improvement work finds failure patterns in execution traces. Sources: [Hamel Husain, evals FAQ](https://hamel.dev/blog/posts/evals-faq/), [Self-Harness, 2026](https://arxiv.org/html/2606.09498v1), [Thoughtworks, feedback flywheel](https://www.thoughtworks.com/en-gb/radar/techniques/feedback-flywheel).
- **Pass/fail with a reason, not a number scale** ([Hamel Husain](https://hamel.dev/blog/posts/evals-faq/why-do-you-recommend-binary-passfail-evaluations-instead-of-1-5-ratings-likert-scales.html), [Arize](https://arize.com/blog/testing-binary-vs-score-llm-evals-on-the-latest-models/)).
- **Keep the whole answer with each entry.** The weekly review reads real outputs, not scores.
- **A human confirms mined entries.** Keyword matching is a first pass only. Confirmation happens in S2, not here.

Skipped:
- **An AI judging every answer now.** We first need my confirmed labels to check that it judges like me. Research on AI graders says agreement must be measured against human labels ([Bias correction with human labels](https://arxiv.org/pdf/2503.05965v4)). It comes back after S2.
- **Hosted labeling tools.** A server and data leaving the machine, for one person.

## Plan

1. **`lib/record.mjs`**: reads one session record and finds "the main answer before a given message". Both scripts need this, so it lives in one place.
   - Answer = the `text` blocks of `assistant` lines since my previous real message.
   - Skip `thinking`, `tool_use` and `tool_result` blocks, and lines marked `isSidechain` (helper agents).
   - A real message from me = a `user` line whose content is a plain string and is not one Claude Code inserts. Those start with `<`, `Caveat:`, `This session is being continued` or `Another Claude session sent a message`, the filters measured 2026-12-11. Lines marked `isMeta` are skipped too: without that, 10 usage-limit notes counted as mine.
   - A line that fails to parse is skipped, never fatal.

   This shape comes from real session records on this machine, not from docs. The format is undocumented.

2. **`bin/mine.mjs`**: the mining script, run as `node bin/mine.mjs`.
   - Reads every `~/.claude/projects/*/*.jsonl`.
   - For each real message of mine that matches the correction phrases, with an answer before it, it saves one entry.
   - The phrase list lives in one place: reframe…, incorrect, didn't/don't understand, jargon, too long, simplif…, you missed, that's not, not correct, redo, confus…. Changed from the list measured 2026-12-11, with my approval:
     - "wrong" and "try again" dropped. 8 of 9 "wrong" hits were about a report or a pasted log, not the answer.
     - "reframe" added. 5 of its 6 extra hits were real corrections.
     - "easy/simple language" and "easy to understand" not added. About 20 of their 37 hits asked for plain words before the answer, so they aren't corrections.
   - Skips entries already in the log by message id, so re-running never adds duplicates. A full run over 90 days takes about 5 seconds, so it needs no "where I stopped" tracking.
   - Prints a summary: new entries, per project, and top phrases.

3. **`hooks/rate.mjs`**: the `rate` hook on `UserPromptSubmit`.
   - The message doesn't match `^rate\s+(pass\+|pass|fail)(?=\s|$)\s*(.*)$` (any case) → exit 0 silently. The first draft had `\b` after the verdict, which saved `rate pass+` as plain `pass`.
   - `rate fail` with no reason → block with "Add a reason, e.g. rate fail too long, jargon". Nothing is saved.
   - Earlier `rate …` messages are skipped when looking for the answer, since blocked messages can still be written to the record. Measured in the live check: a blocked message leaves only a `system` note, so this skip is a safety net.
   - No answer found → block with "No answer found to rate".
   - Otherwise it saves the entry and blocks with a confirmation that quotes the start of the answer, e.g. `Saved pass+ → "Add a global scope so every…"`.
   - Error on a `rate` message → block with "Rating not saved: <reason>". Error on any other message → exit 0. A broken rater must never stop real work.

4. **One log format**, one line per entry in `logs/feedback.jsonl`:
   ```json
   {"id":"<message uuid>","at":"<iso time>","project":"<folder name of cwd>","cwd":"...","session":"...","ccVersion":"...","knight":"main","source":"mined|rated","verdict":"fail|pass|pass+","reason":"<matched phrase, or the rate reason>","prompt":"<my message that led to the answer>","answer":"<full answer>","correction":"<my correcting message, mined only>"}
   ```
   - `id` lets S2 notes point at an entry. Mined: the uuid of my correcting message. Rated: the hook's `prompt_id`, since the `rate` message is never written as a user line.
   - `knight` is always `main`, since only the main session gets a level.
   - `project` is what the scoreboard filters by.
   - There is no `wall` field. S2 adds it in its own notes file.

5. **Register the hook** in `~/.claude/settings.json` under `UserPromptSubmit`, pointing straight at `~/projects/castle/hooks/rate.mjs` with a 10-second timeout. Approved and added 2026-12-11.

6. **One test file**, `test/castle.test.mjs`, run with `node --test`. It uses a fake session record copied from the real shape: thinking, tool call and tool result lines, one helper-agent line, one message Claude Code inserted, and one earlier `rate` line. It asserts that:
   - the answer found is exactly the last main-session text;
   - mining saves the real corrections (a "that's not" and a "reframe") and ignores the inserted messages and a normal follow-up;
   - a second mining run adds nothing;
   - `rate fail` with no reason saves nothing, and a normal message gives no output and exit code 0;
   - `rate pass+` saves the answer with verdict `pass+`.

7. **First run:** mine the 30 days on disk, then do the precision check (read 20 entries).

   Result 2026-12-11:
   - The first run with the original list gave 45 entries, but only 13 of 20 sampled were real. That missed the bar.
   - After dropping two words: 34 entries, 19 of 20 real. After adding "reframe": 42.
   - Live check: `rate pass` saved the answer and Claude didn't reply, `rate fail` alone was refused, and normal messages went through.

## Alternate choices

- **Rating only (O8)** → rejected. It starts at zero and ignores the corrections I already make every day.
- **Mining only (O9)** → not yet. It can't find good examples. The decoration test decides whether `rate` stays.
- **Detecting corrections live inside the hook** → rejected. Weekly mining sees the same data while records are kept 90 days, and it's one less step on every message.
- **Tracking where mining stopped** → rejected. Skipping by id is simpler, and a full run takes about 5 seconds.
- **A `/rate` skill where Claude writes the log** → rejected. It costs a turn, is only as reliable as Claude, and invites apologies.
- **`pass` / `fail` without the `rate` prefix** → rejected. It would catch normal messages that start with "fail…".
- **Bash with jq, or Python** → rejected. Walking records is clearer in JavaScript, and Node is in my stack.

## Execution — skills/tools

- Build: core agent + karpathy-guidelines.
- Check: `node --test`, the precision check, then one live `rate pass+`.
- Review: code-review / simplify, plus my Codex pass.

## Done when

- `node --test` passes.
- The first mining run logs entries from the last 30 days, and at least 14 of 20 sampled are real corrections.
- A second mining run adds nothing.
- Live: `rate pass+` after an answer adds one line with that answer, and Claude never replies.
- Live: `rate fail` alone is refused, and normal messages are unchanged.
- Research after-check:
  - Robust: a broken record line is skipped and never stops a run or a message.
  - Flexible: the phrase list, the log format and answer-finding each live in one place.
  - Adaptable: the log is plain JSON Lines.
- Step done (not module done): mining runs weekly, and the decoration test is applied at two weeks.

## Risks

- **Keyword matching misses corrections in other words and catches some non-corrections.** The first estimate was 73% after filtering. After the word changes, the measured rate was 19 of 20. About 7 real complaints a month are still missed, phrased like "use easy to understand language". S2 confirms each entry, and the phrase list improves from what S2 confirms.
- **It only catches what I said out loud.** That's mostly communication problems. Technical mistakes I fixed quietly need S4's practice tests.
- **The record format is undocumented and can change.** The tests use the real shape, `ccVersion` is saved on every line, and an unknown shape is skipped rather than saved wrong.
- **Record lag (for `rate` only).** The confirmation quotes the rated answer, so a wrong match is visible.
- **Privacy and disk.** `logs/` is git-ignored and stays on this machine. 90 days of records is about 1.6 GB.

## Deviation (if any)

None.
