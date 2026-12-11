// Mines my corrections from Claude Code session records into logs/feedback.jsonl. Run: node bin/mine.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readRecord, turns, entry, loggedIds, append } from '../lib/record.mjs';

// Correction phrases, measured 2026-12-11. Widen from what S2 confirms.
// "wrong" and "try again" dropped 2026-12-11: 8 of 9 "wrong" hits were about a report or a pasted log, not my answer.
// "reframe" added 2026-12-11: 5 of its 6 extra hits were real corrections. "easy/simple language" were not added: most were asked in advance.
const PHRASES = /\b(reframe\w*|incorrect|(?:did|do)n['’]?t understand|jargon|too long|simplif\w*|you missed|that['’]?s not|not correct|redo|confus\w*)\b/i;

const seen = loggedIds();
const perProject = {}, perPhrase = {};
let added = 0;
for (const file of fs.globSync(path.join(os.homedir(), '.claude/projects/*/*.jsonl'))) {
  for (const t of turns(readRecord(file))) {
    const m = t.mine && t.answer && t.text.match(PHRASES);
    if (!m || seen.has(t.mine.uuid)) continue;
    const e = entry(t.mine, {
      // One spelling per phrase: "didnt" and "didn’t" count as "didn't", "thats" as "that's".
      source: 'mined', verdict: 'fail', reason: m[1].toLowerCase().replace(/n['’]?t /, "n't ").replace(/at['’]?s /, "at's "),
      prompt: t.prompt, answer: t.answer, correction: t.text,
    });
    append(e);
    seen.add(e.id);
    added++;
    perProject[e.project] = (perProject[e.project] ?? 0) + 1;
    perPhrase[e.reason] = (perPhrase[e.reason] ?? 0) + 1;
  }
}

const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `  ${n}  ${k}`).join('\n');
console.log(`New entries: ${added}`);
if (added) console.log(`Per project:\n${top(perProject)}\nTop phrases:\n${top(perPhrase)}`);
