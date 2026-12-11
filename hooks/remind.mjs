// SessionStart hook. Says when the weekly review is overdue, nothing otherwise.
// Any error: no output, exit 0. A broken reminder must never stop a session.
import fs from 'node:fs';
import { REVIEW, readRecord } from '../lib/record.mjs';

const DAY = 86_400_000;
const FIRST_DUE = Date.parse('2026-12-18T00:00'); // first review, over the S1 backlog
// ponytail: one-off S1 two-week check. Delete it and its line below after the first review on or after this date.
const CHECK = Date.parse('2026-12-25T00:00');

try {
  const now = Date.parse(process.env.CASTLE_NOW ?? '') || Date.now(); // tests and the live check set the date
  const weeks = fs.existsSync(REVIEW)
    ? readRecord(REVIEW).filter(l => l.kind === 'week').map(l => Date.parse(l.at)).filter(Number.isFinite)
    : [];
  const last = Math.max(...weeks); // -Infinity when there are none
  const lines = [];
  if (weeks.length ? now - last > 7 * DAY : now >= FIRST_DUE) {
    const ago = weeks.length ? `${Math.floor((now - last) / DAY)} days ago` : 'none yet';
    lines.push(`Weekly review due (last: ${ago}). In a terminal: node ~/projects/castle/bin/review.mjs`);
  }
  if (now >= CHECK && last < CHECK) lines.push('S1 two-week check due: the review summary shows the numbers.');
  // Sync write: an async stdout pipe on macOS can lose output at exit.
  if (lines.length) fs.writeSync(1, JSON.stringify({ systemMessage: lines.join('\n') }));
} catch {}
