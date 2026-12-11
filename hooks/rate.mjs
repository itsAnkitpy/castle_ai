// UserPromptSubmit hook. `rate pass|pass+|fail <reason>` logs the latest answer and blocks the message,
// so Claude never sees it. Any other message: no output, exit 0. A broken rater must never stop real work.
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { RATE, readRecord, turns, entry, append } from '../lib/record.mjs';

function rate(input, m) {
  const verdict = m[1].toLowerCase(), reason = m[2].trim();
  if (verdict === 'fail' && !reason) return 'Add a reason, e.g. rate fail too long, jargon';
  const t = turns(readRecord(input.transcript_path)).at(-1);
  if (!t.answer) return 'No answer found to rate';
  append(entry(t.last, {
    id: input.prompt_id ?? randomUUID(), at: new Date().toISOString(),
    source: 'rated', verdict, reason, prompt: t.prompt, answer: t.answer,
  }));
  const start = t.answer.replace(/\s+/g, ' ').trim();
  return `Saved ${verdict} → "${start.length > 60 ? start.slice(0, 60) + '…' : start}"`;
}

let m, reason;
try {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  m = String(input.prompt ?? '').trim().match(RATE);
  if (m) reason = rate(input, m);
} catch (err) {
  if (m) reason = `Rating not saved: ${err.message}`;
}
// Sync write: an async stdout pipe on macOS can lose output at exit.
if (reason) fs.writeSync(1, JSON.stringify({ decision: 'block', reason }));
