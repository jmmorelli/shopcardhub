#!/usr/bin/env node
// tools/universe-edit.mjs — add cards to, or remove cards from, an index universe, with a dated log row.
//
// LEDGER O-151 (CoS, Nov 30 2026; QUEUE Q-115). Tools only: the Build Loop wrote it, it does not apply it.
// Applying it is index work for its owner (G63: Monday price lane at the Dec 7 mark; G48: attended, O-90 b).
//
// What it touches: `universe` (top level, or `sub.<name>.universe` with --sub) and a `universeLog` array
// beside it. Nothing else: never a basket, price, level, divisor or history row. A card that sits in the
// basket cannot be removed here (that needs a divisor step, which is index method).
// BOW26 holds every BCB26 card, so a change to BCB26 (top level or sub BASE) is made to BOW26 at the same
// level in the same run ("in step").
//
// Dry-run by default: prints the change and writes nothing.
//   node tools/universe-edit.mjs --ticker BCB26 --sub BASE --remove <path|num> [--remove ...]
//   node tools/universe-edit.mjs --ticker BCB26 --sub BASE --add "<path>|<num>|<name>" [--add ...]
//   ... --apply --why "<reason>" --source "<KB row or ledger order>" [--date YYYY-MM-DD] [--file data/indices.json]
import fs from 'node:fs';

const PAIRS = { BCB26: 'BOW26' }; // ticker -> the ticker that must move in step

function parseArgs(argv) {
  const a = { add: [], remove: [], apply: false, file: 'data/indices.json' };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = () => { const x = argv[++i]; if (x === undefined) die(`${k} needs a value`); return x; };
    if (k === '--ticker') a.ticker = v();
    else if (k === '--sub') a.sub = v();
    else if (k === '--add') a.add.push(v());
    else if (k === '--remove') a.remove.push(v());
    else if (k === '--apply') a.apply = true;
    else if (k === '--why') a.why = v();
    else if (k === '--source') a.source = v();
    else if (k === '--date') a.date = v();
    else if (k === '--file') a.file = v();
    else if (k === '-h' || k === '--help') { usage(); process.exit(0); }
    else die(`unknown argument ${k}`);
  }
  return a;
}
function usage() {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n'));
}
function die(msg) { console.error(`universe-edit: ${msg}`); process.exit(2); }

function target(idx, ticker, sub) {
  const t = idx[ticker];
  if (!t || typeof t !== 'object' || !Array.isArray(t.universe)) die(`no ticker ${ticker} with a universe`);
  if (!sub) return { node: t, label: ticker };
  const s = t.sub && t.sub[sub];
  if (!s || !Array.isArray(s.universe)) die(`no ${ticker}·${sub} universe`);
  return { node: s, label: `${ticker}·${sub}` };
}
const sameCard = (c, key) => c.path === key || c.num === key;

// Everything except universe/universeLog, so the self-check can prove nothing else moved.
function frozen(idx) {
  return JSON.stringify(idx, (k, v) => (k === 'universe' || k === 'universeLog') ? undefined : v);
}

function main() {
  const a = parseArgs(process.argv.slice(2));
  if (!a.ticker) die('--ticker is required');
  if (!a.add.length && !a.remove.length) die('nothing to do: give --add or --remove');
  if (a.apply && (!a.why || !a.source)) die('--apply needs --why and --source (the KB row or ledger order)');
  const date = a.date || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) die('--date must be YYYY-MM-DD');

  const raw = fs.readFileSync(a.file, 'utf8');
  const idx = JSON.parse(raw);
  const before = frozen(idx);

  const adds = a.add.map(s => {
    const [path, num, ...rest] = s.split('|');
    const name = rest.join('|');
    if (!path || !num || !name) die(`--add "${s}": use "<path>|<num>|<name>"`);
    return { num: num.trim(), name: name.trim(), path: path.trim() };
  });

  const targets = [target(idx, a.ticker, a.sub)];
  if (PAIRS[a.ticker]) targets.push(target(idx, PAIRS[a.ticker], a.sub));

  const plan = []; const errors = [];
  for (const [ti, { node, label }] of targets.entries()) {
    const primary = ti === 0;
    for (const card of adds) {
      if (node.universe.some(c => c.path === card.path)) {
        if (primary) errors.push(`${label}: ${card.path} is already in the universe`);
        else plan.push({ label, node, op: 'skip', card, note: 'already in the universe' });
        continue;
      }
      plan.push({ label, node, op: 'add', card });
    }
    for (const key of a.remove) {
      const card = node.universe.find(c => sameCard(c, key));
      if (!card) {
        if (primary) errors.push(`${label}: ${key} is not in the universe`);
        else plan.push({ label, node, op: 'skip', card: { path: key }, note: 'not in the universe' });
        continue;
      }
      if ((node.basket || []).some(b => b.path === card.path || (b.num && b.num === card.num && b.name === card.name))) {
        errors.push(`${label}: ${card.num} ${card.name} is in the basket; removing it needs a divisor step (index method), not this tool`);
        continue;
      }
      plan.push({ label, node, op: 'remove', card });
    }
  }

  console.log(`universe-edit · ${a.apply ? 'APPLY' : 'dry-run'} · ${a.file} · ${date}`);
  for (const p of plan) {
    const c = p.card;
    console.log(`  ${p.label.padEnd(10)} ${p.op.padEnd(6)} ${c.num || ''} ${c.name || ''} ${c.path}${p.note ? ` (${p.note})` : ''}`);
  }
  for (const t of targets) {
    const n = t.node.universe.length;
    const d = plan.filter(p => p.node === t.node).reduce((s, p) => s + (p.op === 'add' ? 1 : p.op === 'remove' ? -1 : 0), 0);
    console.log(`  ${t.label}: universe ${n} → ${n + d}`);
  }
  if (errors.length) { for (const e of errors) console.error(`  REFUSED ${e}`); process.exit(1); }

  // Make the change in memory, then prove nothing but universe/universeLog moved.
  for (const p of plan) {
    if (p.op === 'skip') continue;
    if (p.op === 'add') p.node.universe.push(p.card);
    else p.node.universe = p.node.universe.filter(c => c.path !== p.card.path);
    (p.node.universeLog ||= []).push({ date, op: p.op, num: p.card.num, name: p.card.name, path: p.card.path, why: a.why || null, source: a.source || null, tool: 'universe-edit' });
  }
  if (frozen(idx) !== before) die('self-check failed: something other than a universe changed; nothing written');
  console.log('  self-check: every level, divisor, basket and history row unchanged');

  if (!a.apply) { console.log('  dry-run: nothing written (add --apply --why --source to write)'); return; }
  fs.writeFileSync(a.file, JSON.stringify(idx, null, 1) + (raw.endsWith('\n') ? '\n' : ''));
  console.log(`  wrote ${a.file}`);
}
main();
