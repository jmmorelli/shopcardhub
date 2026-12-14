#!/usr/bin/env node
// tools/price-truth/tag-released.mjs — backfill the move-guard RELEASE TAG (tools/lib/move-guard.mjs, Price Truth Dec 14 2026)
// on marks written before the guard set it. Compares data/indices.json with an earlier git revision of the same file: a basket
// row that carried heldMove there, carries none now, and was re-marked since (asOf newer, prevAsOf = that held read) is a
// release, and gets released: { at, since, first, prior }. Tag only: price, level, weights and history are untouched.
// Usage: node tools/price-truth/tag-released.mjs --from <rev> [--dry]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const rev = arg("--from"), DRY = process.argv.includes("--dry");
if (!rev) { console.error("usage: --from <rev> [--dry]"); process.exit(2); }
const OLD = JSON.parse(execFileSync("git", ["-C", ROOT, "show", `${rev}:data/indices.json`], { maxBuffer: 1 << 30 }).toString());
const p = path.join(ROOT, "data/indices.json"), IDX = JSON.parse(fs.readFileSync(p, "utf8"));
let n = 0;
for (const [tk, x] of Object.entries(IDX)) {
  if (!x || !Array.isArray(x.basket) || !OLD[tk] || !Array.isArray(OLD[tk].basket)) continue;
  const prev = new Map(OLD[tk].basket.map((b) => [String(b.key || b.num), b]));
  for (const b of x.basket) {
    const o = prev.get(String(b.key || b.num));
    if (!o || !o.heldMove || b.heldMove || b.released || !b.asOf || !o.asOf || b.asOf <= o.asOf || b.prevAsOf !== o.asOf) continue;
    b.released = { at: String(b.asOf).slice(0, 10), since: o.heldMove.since, first: o.heldMove.proposed, prior: o.heldMove.prior };
    n++; console.log(`${tk} ${b.name} #${b.num}: released ${b.prevPrice} → ${b.price} (held read ${o.heldMove.proposed} since ${o.heldMove.since})`);
  }
}
if (n && !DRY) fs.writeFileSync(p, JSON.stringify(IDX, null, 1) + "\n");
console.log(`${n} release tag(s)${DRY ? " (dry)" : " written"}`);
