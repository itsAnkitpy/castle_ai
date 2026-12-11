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
const base = () => ({ parentUuid: null, isSidechain: false, uuid: `u${++n}`, timestamp: `2026-12-11T10:00:${String(n).padStart(2, '0')}Z`, cwd: '/Users/apple/projects/demo', sessionId: 's1', version: '2.1.345' });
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
