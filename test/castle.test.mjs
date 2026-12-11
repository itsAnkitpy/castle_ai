// Run: node --test
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readRecord, turns } from '../lib/record.mjs';

const root = path.join(import.meta.dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'castle-'));
const log = path.join(tmp, 'feedback.jsonl');
const env = { ...process.env, HOME: tmp, CASTLE_LOG: log };
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

// Field names and block shapes copied from real records (Claude Code 2.1.3xx).
let n = 0;
const base = () => ({ parentUuid: null, isSidechain: false, uuid: `u${++n}`, timestamp: `2026-12-01T10:00:${String(n).padStart(2, '0')}Z`, cwd: '/Users/apple/projects/demo', sessionId: 's1', version: '2.1.345' });
const me = content => ({ ...base(), type: 'user', message: { role: 'user', content }, origin: { kind: 'human' }, promptSource: 'typed' });
const ai = (...content) => ({ ...base(), type: 'assistant', message: { role: 'assistant', content } });
const text = t => ({ type: 'text', text: t });

const lines = [
  me('How should tenants be kept apart?'),
  ai(text('Row-level isolation with a global scope on each model.')),
  me('Reframe in easy language'),
  ai(text('Every row carries its company, and every query filters by it.')),
  me('Add tenant scoping to orders'),
  ai({ type: 'thinking', thinking: '', signature: 'x' }),
  ai(text('Scoped every query.')),
  me('Thats not it, it leaks across tenants'),
  ai({ type: 'thinking', thinking: '', signature: 'x' }),
  ai(text('Looking at the global scope.')),
  ai({ type: 'tool_use', id: 't1', name: 'Read', input: {} }),
  { ...base(), type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'wrong file' }] } },
  ai(text('Add a global scope so every query filters by tenant.')),
  { ...ai(text('helper agent text')), isSidechain: true },
  { ...me('<command-name>/compact</command-name> redo'), origin: undefined },
  { ...me('[Usage limit reached] the answer was incorrect'), isMeta: true },
  me('rate pass'),
];
const record = path.join(tmp, '.claude/projects/-Users-apple-projects-demo/s1.jsonl');
fs.mkdirSync(path.dirname(record), { recursive: true });
fs.writeFileSync(record, lines.map(l => JSON.stringify(l)).join('\n') + '\n{broken line\n');

const logLines = () => (fs.existsSync(log) ? readRecord(log) : []);
const mine = () => execFileSync(process.execPath, ['bin/mine.mjs'], { cwd: root, env, encoding: 'utf8' });
const rate = prompt => execFileSync(process.execPath, ['hooks/rate.mjs'], {
  cwd: root, env, encoding: 'utf8',
  input: JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id: 's1', prompt_id: `p-${prompt}`, transcript_path: record, cwd: '/Users/apple/projects/demo', prompt }),
});

test('the answer found is exactly the main-session text since my last real message', () => {
  const last = turns(readRecord(record)).at(-1);
  assert.equal(last.answer, 'Looking at the global scope.\n\nAdd a global scope so every query filters by tenant.');
  assert.equal(last.prompt, 'Thats not it, it leaks across tenants');
});

test('mining saves the real corrections once and ignores inserted messages', () => {
  mine();
  const [reframe, ...got] = logLines();
  assert.equal(got.length, 1);
  assert.equal(reframe.reason, 'reframe');
  assert.equal(reframe.answer, 'Row-level isolation with a global scope on each model.');
  assert.equal(got[0].correction, 'Thats not it, it leaks across tenants');
  assert.equal(got[0].answer, 'Scoped every query.');
  assert.equal(got[0].prompt, 'Add tenant scoping to orders');
  assert.equal(got[0].project, 'demo');
  assert.equal(got[0].reason, "that's not");
  assert.match(mine(), /New entries: 0/);
  assert.equal(logLines().length, 2);
});

test('rate: a fail needs a reason, normal messages pass through, pass+ saves the answer', () => {
  const before = logLines().length;
  assert.match(JSON.parse(rate('rate fail')).reason, /Add a reason/);
  assert.equal(rate('fail fast here, then retry'), '');
  assert.equal(logLines().length, before);

  assert.match(JSON.parse(rate('rate pass+')).reason, /^Saved pass\+ → "Looking at the global scope\. Add/);
  const e = logLines().at(-1);
  assert.equal(e.verdict, 'pass+');
  assert.equal(e.source, 'rated');
  assert.equal(e.answer, 'Looking at the global scope.\n\nAdd a global scope so every query filters by tenant.');
});

test('remind: quiet until a review is due, then says so; a broken review log never stops a session', () => {
  const review = path.join(tmp, 'review.jsonl');
  const week = at => JSON.stringify({ kind: 'week', at, change: '', delete: '' }) + '\n';
  const remind = (now, content) => {
    fs.rmSync(review, { recursive: true, force: true });
    if (content === 'dir') fs.mkdirSync(review); // unreadable as a file: the hook's read throws
    else if (content !== undefined) fs.writeFileSync(review, content);
    const out = execFileSync(process.execPath, ['hooks/remind.mjs'], { cwd: root, env: { ...env, CASTLE_NOW: now }, encoding: 'utf8' });
    return out && JSON.parse(out).systemMessage;
  };
  assert.equal(remind('2026-12-17T12:00Z'), '');
  assert.match(remind('2026-12-18T12:00Z'), /^Weekly review due \(last: none yet\)\. In a terminal: node .*bin\/review\.mjs$/);
  assert.equal(remind('2026-12-24T12:00Z', week('2026-12-18T10:00:00.000Z')), '');
  assert.match(remind('2026-12-26T00:00Z', week('2026-12-18T10:00:00.000Z')), /last: 7 days ago/);
  const both = remind('2026-12-27T12:00Z', week('2026-12-18T10:00:00.000Z'));
  assert.match(both, /last: 9 days ago/);
  assert.match(both, /\nS1 two-week check due/);
  assert.equal(remind('2026-12-27T12:00Z', week('2026-12-26T10:00:00.000Z')), '');
  assert.match(remind('2026-12-20T12:00Z', '{broken line\n' + JSON.stringify({ kind: 'label', id: 'x' }) + '\n'), /none yet/);
  assert.equal(remind('2026-12-20T12:00Z', 'dir'), '');
});

test('review: labels each entry once, q stops without finishing, the summary counts the logs', () => {
  const reviewLog = path.join(tmp, 'review.jsonl');
  fs.rmSync(reviewLog, { recursive: true, force: true });
  const review = keys => execFileSync(process.execPath, ['bin/review.mjs'], { cwd: root, env, encoding: 'utf8', input: keys });
  const saved = () => readRecord(reviewLog);

  // A test rating, to be marked n. The log now holds, oldest first: the "reframe" correction,
  // the "thats not" correction, the rate pass+, this rate pass.
  rate('rate pass');
  let out = review('y\nclarity\nn\nq\n');
  assert.match(out, /New entries: 0/);
  // In the order it happened: my question, the answer, my correction, then the question about it.
  assert.match(out, /1 of 4 ─+ {2}1 Dec · demo\n\n1\. YOU ASKED:\n {3}How should tenants be kept apart\?\n\n2\. I ANSWERED:\n {3}Row-level isolation with a global scope on each model\.\n\n3\. THEN YOU SAID:\n {3}Reframe in easy language\n\nWas step 3 a complaint about my answer in step 2\?/);
  assert.match(out, /Type a short name, e\.g\. plain language:\n> /);
  assert.match(out, /Stopped\. 2 answers saved/);
  assert.deepEqual(saved().map(l => [l.kind, l.real, l.wall]), [['label', true, 'clarity'], ['label', false, null]]);

  out = review('y\n1\nn\nshorter answers\n\n');
  assert.match(out, /1 of 2 [\s\S]*3\. THEN YOU RATED IT:\n {3}rate pass\+ *\n\nWas this a real rating, not a test\?/);
  assert.match(out, /What was good about it\? Same kind as one below\? Type its number\. A new kind\? Type a short name\.\n {2}1 {2}clarity\n> /);
  assert.match(out, /Done\. This time you checked 2: 1 real, 1 not\./);
  assert.match(out, /^ {2}1 \/ 2 {2}clarity$/m);
  // Only mined entries have words: the two ratings must not add a line here.
  assert.match(out, /all time\):\n {2}1 \/ 0 {2}reframe\n {2}0 \/ 1 {2}that's not\n\nFor the 25 December/);
  assert.match(out, /1 real ratings so far \(need 10\), 0 new complaints found since 12 December \(need 10\)\./);
  const [, , pass, , week] = saved();
  assert.equal(pass.wall, 'clarity');
  assert.deepEqual([week.kind, week.change, week.delete], ['week', 'shorter answers', '']);

  out = review('\n\n');
  assert.doesNotMatch(out, /YOU ASKED/);
  assert.match(out, /Done\. This time you checked 0/);
  assert.equal(saved().filter(l => l.kind === 'week').length, 2);
});
