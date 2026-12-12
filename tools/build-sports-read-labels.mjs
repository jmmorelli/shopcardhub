#!/usr/bin/env node
// build-sports-read-labels.mjs — a dated "read" line above the price table on the sports pages that have no sold reader
// (Q-181, Build Loop, Dec 11 2026 PT; LEDGER O-150, ruled Dec 8 (6); LANE-RULES R49 (h)).
//
// Why: 20 sports pages sit past the 21-day price stamp and no lane can re-read them (the sports sold reader 403s to cloud
// runs). The ruling: date them, no figure typed. Each page already carries a data-prices-updated stamp written by its
// creator; this tool prints that stamp's date as a visible line right above the page's price table, so a collector sees
// how old the prices are where the prices are.
//
// What it owns: ONLY the line between its own sub-markers, placed just before the first <div class="roi-table-wrap">
// that holds a roi-price cell:
//   <!-- LINE:READ:prices --><p class="read-label" …>Prices below: read <Mon D, YYYY> or earlier.</p><!-- /LINE:READ:prices -->
// The date is the data-prices-updated stamp nearest that table (no figure, no price). A page with no price table, or whose
// table sits inside a generated START/END block, is left alone and reported. Never touches anything else.
//
// Usage: node tools/build-sports-read-labels.mjs [--check]   (--check: exit 1 if any page would change; writes nothing)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const PAGES = [
  "topps-series-2-2026", "best-football-cards-under-50", "fernando-mendoza-rookie-cards", "topps-flagship-football",
  "victor-wembanyama-rookie-cards", "wnba-cards-2026", "topps-heritage-football-2026", "panini-obsidian-football-2026",
  "topps-chrome-formula-1-2026", "topps-allen-ginter-2026", "bowman-sapphire-2026", "mlb-cards",
  "topps-definitive-basketball", "bowman-football", "topps-pristine-basketball", "topps-chrome-baseball-2026",
  "bowman-chrome-baseball-2026", "nfl-rookie-cards-2026", "topps-chrome-updates-basketball", "topps-cosmic-chrome-baseball-2026",
];
const OPEN = "<!-- LINE:READ:prices -->", CLOSE = "<!-- /LINE:READ:prices -->";
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmt = (iso) => { const d = new Date(iso + "T00:00:00Z"); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
const line = (iso) => `${OPEN}<p class="read-label" style="font-size:12px;color:var(--text-dim);margin:24px 2px -20px;">Prices below: read ${fmt(iso)} or earlier.</p>${CLOSE}`;

function insideGenerated(html, at) {
  const before = html.slice(0, at);
  const opens = [...before.matchAll(/<!-- ([A-Z0-9:_-]+):START/g)].map((m) => m[1]);
  const closes = [...before.matchAll(/<!-- ([A-Z0-9:_-]+):END/g)].map((m) => m[1]);
  return [...new Set(opens)].filter((o) => opens.filter((x) => x === o).length > closes.filter((x) => x === o).length);
}

let changed = 0;
for (const slug of PAGES) {
  const file = path.join(REPO, `${slug}.html`);
  if (!fs.existsSync(file)) { console.log(`${slug}: missing; skipped`); continue; }
  let h = fs.readFileSync(file, "utf8");
  const owned = new RegExp(`${OPEN}[\\s\\S]*?${CLOSE.replace(/\//g, "\\/")}`);
  const base = h.replace(owned, ""); // read the page without our own line
  const cell = base.search(/class="roi-price"/);
  if (cell < 0) { console.log(`${slug}: no price table; left alone (its stamp text dates it)`); continue; }
  const wrap = base.lastIndexOf('<div class="roi-table-wrap">', cell);
  if (wrap < 0) { console.log(`${slug}: price cells outside a roi-table-wrap; left alone`); continue; }
  const gen = insideGenerated(base, wrap);
  if (gen.length) { console.log(`${slug}: table inside ${gen.join(",")}; left alone`); continue; }
  const stamps = [...base.matchAll(/data-prices-updated="(\d{4}-\d{2}-\d{2})"/g)];
  if (!stamps.length) { console.log(`${slug}: no data-prices-updated stamp; left alone`); continue; }
  const near = stamps.reduce((a, b) => (Math.abs(b.index - wrap) < Math.abs(a.index - wrap) ? b : a));
  const want = line(near[1]);
  let out;
  if (owned.test(h)) out = h.replace(owned, want);
  else {
    // insert on its own line, before the wrap, keeping the wrap's indentation
    const ls = base.lastIndexOf("\n", wrap) + 1;
    const indent = base.slice(ls, wrap);
    out = base.slice(0, ls) + indent + want + "\n" + base.slice(ls);
  }
  if (out === h) { console.log(`${slug}: unchanged (read ${fmt(near[1])})`); continue; }
  changed++;
  if (CHECK) { console.log(`${slug}: would change → read ${fmt(near[1])}`); continue; }
  fs.writeFileSync(file, out);
  console.log(`${slug}: line → read ${fmt(near[1])}`);
}
if (CHECK && changed) process.exit(1);
