// Reads Claude Code session records (undocumented format, shape measured 2026-12-11) and owns the feedback log format.
import fs from 'node:fs';
import path from 'node:path';

export const LOG = process.env.CASTLE_LOG ?? path.join(import.meta.dirname, '../logs/feedback.jsonl');
// S2's notes on the entries. Next to the feedback log, so tests that move one move both.
export const REVIEW = path.join(path.dirname(LOG), 'review.jsonl');

// `rate pass|pass+|fail <reason>`. Lookahead, not \b: \b after "pass+" would need a letter next.
export const RATE = /^rate\s+(pass\+|pass|fail)(?=\s|$)\s*(.*)$/is;

// User lines Claude Code writes itself, not messages I typed.
const INSERTED = ['<', 'Caveat:', 'This session is being continued', 'Another Claude session sent a message'];

// One parsed object per line. A broken line is skipped, never fatal.
export function readRecord(file) {
  return fs.readFileSync(file, 'utf8').split('\n').flatMap(l => {
    try { const o = JSON.parse(l); return o && typeof o === 'object' ? [o] : []; } catch { return []; }
  });
}

// Text of a message I really typed, or null. `rate` messages don't count: blocked ones can still land in the record.
function myText(line) {
  const c = line.message?.content;
  if (line.type !== 'user' || line.isSidechain || line.isMeta || typeof c !== 'string') return null;
  if (INSERTED.some(p => c.startsWith(p)) || RATE.test(c.trim())) return null;
  return c;
}

// Each of my messages with the main answer before it and the message of mine that led to that answer.
// The last item (mine: null) is the latest answer, not replied to yet.
export function turns(lines) {
  const out = [];
  let prompt = null, texts = [], last = null;
  for (const line of lines) {
    if (line.isSidechain) continue;
    if (line.type === 'assistant' && Array.isArray(line.message?.content)) {
      const t = line.message.content.filter(b => b?.type === 'text' && b.text).map(b => b.text);
      if (t.length) { texts.push(...t); last = line; }
      continue;
    }
    const text = myText(line);
    if (text == null) continue;
    out.push({ mine: line, text, prompt, answer: texts.join('\n\n'), last });
    prompt = text; texts = []; last = null;
  }
  out.push({ mine: null, text: null, prompt, answer: texts.join('\n\n'), last });
  return out;
}

// The one log format. `from` is the record line the entry hangs on; `fields` fills or overrides the rest.
export function entry(from, fields) {
  return {
    id: from.uuid, at: from.timestamp, project: path.basename(from.cwd ?? ''), cwd: from.cwd,
    session: from.sessionId, ccVersion: from.version, knight: 'main', ...fields,
  };
}

export function loggedIds() {
  return new Set(fs.existsSync(LOG) ? readRecord(LOG).map(e => e.id) : []);
}

export function append(e) {
  fs.mkdirSync(path.dirname(LOG), { recursive: true });
  fs.appendFileSync(LOG, JSON.stringify(e) + '\n');
}
