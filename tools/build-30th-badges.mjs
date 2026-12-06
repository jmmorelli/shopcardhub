#!/usr/bin/env node
// build-30th-badges.mjs — the launch-state badge of the Ultra-Premium Collection tile in the 30th Celebration page's
// BUYBOX (Q-141, Build Loop, Dec 6 2026; LANE-RULES R49 (h)).
//
// Why: /pokemon-30th-anniversary-2026's BUYBOX block was written once (Sep 17, 2026) and no regen tool owns it. Its UPC tile
// badge "Wave 4 · Shipping since Nov 6" turned 31 days old on Dec 6 and audit-site's stale-date-badge rule FAILed, which put
// the one gate (tools/gate.sh) red on main for every pushing lane.
//
// What it owns: ONLY the text of that one badge, between its own sub-markers
//   <!-- LINE:30TH:upc-badge -->…<!-- /LINE:30TH:upc-badge -->
// The first run wraps the typed text; every later run rewrites what sits between them.
//   under 30 days after the ship date → "Wave 4 &middot; Shipping since <Mon D>"
//   from day 30 (audit-site FAILs a badge date older than 30 days) → "Wave 4 &middot; Shipping now" (the wording of the page's other shipped tiles)
// Ship date: the UPC shipped Fri Nov 6, 2026 (Pokémon KB [HIGH]; GAPS P45 "shipped Nov 6, 2026"). No price, no figure.
// It never touches anything else on the page.
//
// Usage: node tools/build-30th-badges.mjs [--check]   (--check: exit 1 if the page would change; writes nothing)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const TODAY = process.env.BADGE_TODAY || new Date().toISOString().slice(0, 10);
const FILE = "pokemon-30th-anniversary-2026.html";
const SHIP = "2026-11-06";
const TYPED = "Wave 4 &middot; Shipping since Nov 6";
const OPEN = "<!-- LINE:30TH:upc-badge -->", CLOSE = "<!-- /LINE:30TH:upc-badge -->";
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const days = (Date.parse(TODAY) - Date.parse(SHIP)) / 864e5;
const d = new Date(SHIP + "T00:00:00Z");
const text = days >= 30 ? "Wave 4 &middot; Shipping now" : `Wave 4 &middot; Shipping since ${MON[d.getUTCMonth()]} ${d.getUTCDate()}`;

const p = path.join(REPO, FILE);
const h = fs.readFileSync(p, "utf8");
const box = /<!-- BUYBOX:START[\s\S]*?<!-- BUYBOX:END -->/.exec(h);
if (!box) { console.error(`${FILE}: no BUYBOX block`); process.exit(2); }
let b = box[0];
const re = new RegExp(`${OPEN}[\\s\\S]*?${CLOSE.replace(/\//g, "\\/")}`);
if (re.test(b)) b = b.replace(re, `${OPEN}${text}${CLOSE}`);
else {
  const typed = `<span class="bb-badge">${TYPED}</span>`;
  if (b.split(typed).length !== 2) { console.error(`${FILE}: typed badge not found once; nothing written`); process.exit(2); }
  b = b.replace(typed, `<span class="bb-badge">${OPEN}${text}${CLOSE}</span>`);
}
const out = h.slice(0, box.index) + b + h.slice(box.index + box[0].length);
if (out === h) { console.log(`${FILE}: unchanged (${text})`); process.exit(0); }
if (CHECK) { console.log(`${FILE}: would change → ${text}`); process.exit(1); }
fs.writeFileSync(p, out);
console.log(`${FILE}: badge → ${text}`);
