#!/usr/bin/env node
// build-30th-dlr-line.mjs — the Delta Reign sentence in the 30th Celebration page's "set at a glance" intro
// (Q-183, Build Loop, Dec 11 2026 PT; Pokémon KB GAPS P112; LANE-RULES R49 (h)).
//
// Why: the sentence sits inside the FOLD region of /pokemon-30th-anniversary-2026. build-guide-fold.mjs only wraps that
// region once (it refuses to re-wrap) and owns none of its lines, so the creator-written "Delta Reign follows on Nov 6, 2026."
// stayed in the future tense after Delta Reign released (Fri Nov 6, 2026, Pokémon KB [HIGH]).
//
// What it owns: ONLY the text between its own sub-markers
//   <!-- LINE:30TH:dlr-next -->…<!-- /LINE:30TH:dlr-next -->
// The first run wraps the typed sentence; every later run rewrites what sits between them:
//   before the release date → "Delta Reign follows on Nov 6, 2026."
//   on or after it          → "Delta Reign followed on Nov 6, 2026."
// No price, no figure. It never touches anything else on the page.
//
// Usage: node tools/build-30th-dlr-line.mjs [--check]   (--check: exit 1 if the page would change; writes nothing)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const TODAY = process.env.LINE_TODAY || new Date().toISOString().slice(0, 10);
const FILE = "pokemon-30th-anniversary-2026.html";
const RELEASE = "2026-11-06"; // Delta Reign street date, Pokémon KB [HIGH]
const TYPED = "Delta Reign follows on Nov 6, 2026.";
const OPEN = "<!-- LINE:30TH:dlr-next -->", CLOSE = "<!-- /LINE:30TH:dlr-next -->";

const text = TODAY >= RELEASE ? "Delta Reign followed on Nov 6, 2026." : "Delta Reign follows on Nov 6, 2026.";
const p = path.join(REPO, FILE);
const h = fs.readFileSync(p, "utf8");
const re = new RegExp(`${OPEN}[\\s\\S]*?${CLOSE.replace(/\//g, "\\/")}`);
let out;
if (re.test(h)) out = h.replace(re, `${OPEN}${text}${CLOSE}`);
else {
  const anchor = `the Elite Trainer Box is the flagship. ${TYPED}</p>`;
  if (h.split(anchor).length !== 2) { console.error(`${FILE}: typed sentence not found once; nothing written`); process.exit(2); }
  out = h.replace(anchor, `the Elite Trainer Box is the flagship. ${OPEN}${text}${CLOSE}</p>`);
}
if (out === h) { console.log(`${FILE}: unchanged (${text})`); process.exit(0); }
if (CHECK) { console.log(`${FILE}: would change → ${text}`); process.exit(1); }
fs.writeFileSync(p, out);
console.log(`${FILE}: line → ${text}`);
