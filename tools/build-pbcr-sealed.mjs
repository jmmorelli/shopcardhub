#!/usr/bin/env node
// build-pbcr-sealed.mjs — Q-096 (Build Loop, Nov 29 2026; O-03 (C), reassigned to the Loop by the CoS review of Nov 28).
//
// Bakes the sealed SOLD figures on /pitch-black-vs-chaos-rising from our dated sealed marks in data/sealed-prices.json
// (the same rows /pokemon-booster-box-prices prints: median of completed eBay sales PriceCharting lists, with n and the
// first and last sale date). Two places:
//   1. the hero "Sold, eBay, to <date>" line under each set   → <!-- PBCR:SOLD:hero-<tk>:START/END -->
//   2. the three sealed "sold" table rows (box, ETB, bundle)   → <!-- PBCR:SOLD:<kind>:START/END --> around the row's two cells
// Each cell's eBay link is carried through byte-for-byte (never rebuilt). The green edge goes to the lower median (the
// cheaper entry); a tie gets none. A product missing from the marks file leaves its block untouched and is reported.
// Index rows, singles and ask rows are not touched (no marks file is named for them).
//
// Usage: node tools/build-pbcr-sealed.mjs [--check]   (--check exits 1 if the page would change)

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGE = path.join(REPO, "pitch-black-vs-chaos-rising.html");
const CHECK = process.argv.includes("--check");

const cfg = JSON.parse(fs.readFileSync(path.join(REPO, "data/sealed-prices.json"), "utf8"));
const byId = new Map();
for (const g of cfg.groups || []) for (const p of g.products || []) byId.set(p.id, p);

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const md = (iso) => { const [, m, d] = String(iso).split("-").map(Number); return `${MON[m - 1]} ${d}`; };
const usd = (n) => "$" + Number(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const ok = (p) => p && Number.isFinite(p.price) && p.price > 0 && Number.isFinite(p.n) && p.n > 0 && p.asOf && p.from;

const SIDES = ["pb26", "cr26"]; // table column order: Pitch Black, then Chaos Rising
const ROWS = [
  { kind: "box", id: (s) => `${s}-box` },
  { kind: "etb", id: (s) => `${s}-etb` },
  { kind: "bundle", id: (s) => `${s}-bundle` },
];

let html = fs.readFileSync(PAGE, "utf8");
const before = html;
const missing = [];

function block(name, render) {
  const S = `<!-- PBCR:SOLD:${name}:START -->`, E = `<!-- PBCR:SOLD:${name}:END -->`;
  const a = html.indexOf(S), b = html.indexOf(E);
  if (a < 0 || b < a) throw new Error(`marker ${name} not found in ${path.basename(PAGE)}`);
  const inner = html.slice(a + S.length, b);
  const out = render(inner);
  if (out == null) return;
  html = html.slice(0, a + S.length) + out + html.slice(b);
}

// 1. hero lines
for (const s of SIDES) {
  const etb = byId.get(`${s}-etb`), box = byId.get(`${s}-box`);
  if (!ok(etb) || !ok(box)) { missing.push(`hero-${s}`); continue; }
  const asOf = etb.asOf >= box.asOf ? etb.asOf : box.asOf;
  block(`hero-${s}`, () => `Sold, eBay, to ${md(asOf)}: Elite Trainer Box <b>${usd(etb.price)}</b> &middot; ${etb.n} sales &middot; Booster box <b>${usd(box.price)}</b> &middot; ${box.n} sales`);
}

// 2. table rows
for (const r of ROWS) {
  const ps = SIDES.map((s) => byId.get(r.id(s)));
  if (!ps.every(ok)) { missing.push(r.kind); continue; }
  block(r.kind, (inner) => {
    const links = [...inner.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]);
    if (links.length !== 2) throw new Error(`row ${r.kind}: expected 2 eBay links inside the block, found ${links.length}`);
    const lo = Math.min(ps[0].price, ps[1].price);
    const tie = ps[0].price === ps[1].price;
    const cells = ps.map((p, i) => {
      const cls = !tie && p.price === lo ? ' class="win"' : "";
      return `<td${cls}><span class="fig roi-price">${usd(p.price)}</span><span class="sub">median of ${p.n} eBay sales, ${md(p.from)}&ndash;${md(p.asOf)} &middot; sold, sealed &middot; PriceCharting</span>${links[i]}</td>`;
    });
    return "\n      " + cells.join("\n      ") + "\n      ";
  });
}

// 3. the hero price stamp (O-150, Commissioner Dec 1 2026; Deal Hunter): the newest prices on the page are these sealed
//    sold marks, so the stamp carries their read date and says what it covers. The older figures (Oct 23 asks and chase
//    comps, Oct 19 index tables) each print their own read date where they sit.
const longDay = (iso) => { const [y, m, d] = String(iso).split("-").map(Number); return `${MON[m - 1]} ${d}, ${y}`; };
if (!missing.length && /^\d{4}-\d{2}-\d{2}$/.test(cfg.read || "")) {
  html = html.replace(/<span data-prices-updated="[^"]*">[^<]*<b>[^<]*<\/b>[^<]*<\/span>/, () => `<span data-prices-updated="${cfg.read}">Sealed sold prices updated <b>${longDay(cfg.read)}</b>; older figures show their own dates</span>`);
}

if (missing.length) console.error(`build-pbcr-sealed: no complete mark for ${missing.join(", ")}; left as is`);
const changed = html !== before;
if (CHECK) { console.log(changed ? "build-pbcr-sealed: page is behind the marks" : "build-pbcr-sealed: up to date"); process.exit(changed ? 1 : 0); }
if (changed) fs.writeFileSync(PAGE, html);
console.log(`build-pbcr-sealed: ${changed ? "wrote" : "no change to"} ${path.basename(PAGE)} (marks read ${cfg.read || "?"})`);
