// Weekly review (S2). Run in a terminal: node bin/review.mjs
// Mines first, then shows each unchecked entry one at a time. Every answer is saved the moment it's given.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { execFileSync } from 'node:child_process';
import { LOG, REVIEW, readRecord } from '../lib/record.mjs';

// ponytail: S1 two-week check, delete with its summary line after the first review on or after 25 December.
// The first mining run covered everything up to 11 December, so "new" starts the day after.
const AFTER_GO_LIVE = Date.parse('2026-12-12T00:00');

execFileSync(process.execPath, [path.join(import.meta.dirname, 'mine.mjs')], { stdio: 'inherit' });

const read = f => (fs.existsSync(f) ? readRecord(f) : []);
const entries = read(LOG);
const labels = read(REVIEW).filter(l => l.kind === 'label');
const checked = new Set(labels.map(l => l.id));
const todo = entries.filter(e => !checked.has(e.id)).sort((a, b) => String(a.at).localeCompare(String(b.at)));
const now = []; // labels given in this review

fs.mkdirSync(path.dirname(REVIEW), { recursive: true });
const save = line => fs.appendFileSync(REVIEW, JSON.stringify(line) + '\n');
const count = xs => xs.reduce((o, x) => ((o[x] = (o[x] ?? 0) + 1), o), {});
const biggest = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
const cut = (s, n) => {
  s = String(s ?? '').trim();
  s = s.length > n ? `${s.slice(0, n)}… (${s.length - n} more characters not shown)` : s;
  return s.replace(/\n/g, '\n   '); // indented under its heading
};

// Stdin as an async line queue: works the same when keys are typed and when tests pipe them in.
const rl = readline.createInterface({ input: process.stdin });
const lines = rl[Symbol.asyncIterator]();
const STOP = Symbol('stop');
async function ask(question) {
  process.stdout.write(question);
  const { value, done } = await lines.next();
  if (done) throw STOP;
  return value.trim();
}

async function review() {
  for (const [i, e] of todo.entries()) {
    // Shown in the order it happened: my question, the answer, then what I did about it.
    const rated = e.source === 'rated';
    const date = new Date(e.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    console.log(`\n──────── ${i + 1} of ${todo.length} ────────  ${date} · ${e.project}\n`);
    console.log(`1. YOU ASKED:\n   ${cut(e.prompt, 300)}\n`);
    console.log(`2. I ANSWERED:\n   ${cut(e.answer, 800)}\n`);
    console.log(rated ? `3. THEN YOU RATED IT:\n   ${cut(`rate ${e.verdict} ${e.reason ?? ''}`, 800)}` : `3. THEN YOU SAID:\n   ${cut(e.correction, 800)}`);
    const question = rated ? 'Was this a real rating, not a test?' : 'Was step 3 a complaint about my answer in step 2?';
    let key;
    do key = (await ask(`\n${question}\n   y = yes   n = no   s = skip   q = stop for now\n> `)).toLowerCase();
    while (!['y', 'n', 's', 'q'].includes(key));
    if (key === 'q') throw STOP;
    if (key === 's') continue;
    let wall = null;
    if (key === 'y') {
      const walls = biggest(count(labels.filter(l => l.real).map(l => l.wall))).map(([w]) => w);
      const what = rated && e.verdict !== 'fail' ? 'What was good about it?' : 'What kind of mistake was it?';
      // Typing a new name for an old kind splits the counts (2026-12-11: one problem became three).
      const how = walls.length ? 'Same kind as one below? Type its number. A new kind? Type a short name.' : 'Type a short name, e.g. plain language:';
      const list = walls.map((w, j) => `  ${j + 1}  ${w}\n`).join('');
      let a;
      do a = await ask(`${what} ${how}\n${list}> `);
      while (!a);
      wall = walls[Number(a) - 1] ?? a.toLowerCase();
    }
    const label = { kind: 'label', id: e.id, at: new Date().toISOString(), real: key === 'y', wall };
    save(label);
    labels.push(label);
    now.push(label);
  }

  // Every number below comes from a log line.
  const real = now.filter(l => l.real);
  console.log(`\nDone. This time you checked ${now.length}: ${real.length} real, ${now.length - real.length} not.`);
  const weekWalls = count(real.map(l => l.wall));
  console.log('\nKinds (this time / all time):');
  for (const [w, n] of biggest(count(labels.filter(l => l.real).map(l => l.wall)))) console.log(`  ${weekWalls[w] ?? 0} / ${n}  ${w}`);
  const byId = new Map(entries.map(e => [e.id, e]));
  const phrases = {};
  for (const l of labels) {
    const e = byId.get(l.id);
    if (e?.source === 'mined') (phrases[e.reason] ??= [0, 0])[l.real ? 0 : 1]++;
  }
  console.log('\nWords that picked out complaints (real / not, all time):');
  for (const [p, [r, f]] of Object.entries(phrases).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1])) console.log(`  ${r} / ${f}  ${p}`);
  const rateUses = labels.filter(l => l.real && byId.get(l.id)?.source === 'rated').length;
  const newMined = entries.filter(e => e.source === 'mined' && Date.parse(e.at) >= AFTER_GO_LIVE).length;
  console.log(`\nFor the 25 December check: ${rateUses} real ratings so far (need 10), ${newMined} new complaints found since 12 December (need 10).`);

  const change = await ask('\nWhat will you change this week? (press Enter to skip)\n> ');
  const del = await ask('What will you delete? (press Enter to skip)\n> ');
  save({ kind: 'week', at: new Date().toISOString(), change, delete: del });
  console.log('Review saved. The reminder stays quiet for 7 days.');
}

try {
  await review();
} catch (err) {
  if (err !== STOP) throw err;
  console.log(`\nStopped. ${now.length} answers saved. Run it again to carry on.`);
}
rl.close();
