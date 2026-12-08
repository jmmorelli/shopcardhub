#!/usr/bin/env node
// build-pbcr-title.mjs — Q-152 (Build Loop, Dec 8 2026; Indexing handoff IX-12, BET-20261206-1).
//
// Writes the <title> of /pitch-black-vs-chaos-rising from data/indices.json, never typed (R49 e).
// The as-of date is the one the page's own H1 prints ("Index … as of Nov 23"), so the title always
// agrees with the H1, og:title and meta that sit beside it. Levels are the PB26 / CR26 history rows
// for that date. If the H1's levels and the data disagree, nothing is written.
// Usage: node tools/build-pbcr-title.mjs [--check]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const PAGE = path.join(REPO, "pitch-black-vs-chaos-rising.html");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const html = fs.readFileSync(PAGE, "utf8");
const h1 = html.match(/<h1>[\s\S]*?Index ([\d.]+) vs ([\d.]+) as of ([A-Z][a-z]{2}) (\d{1,2})<\/em><\/h1>/);
if (!h1) { console.error("build-pbcr-title: H1 as-of line not found; nothing written"); process.exit(1); }
const [, h1pb, h1cr, mon, day] = h1;

const idx = JSON.parse(fs.readFileSync(path.join(REPO, "data/indices.json"), "utf8"));
const list = Array.isArray(idx) ? idx : (idx.indices || Object.values(idx));
const byPage = (p) => list.find((x) => x && x.page === p);
const pb = byPage("/pitch-black-index"), cr = byPage("/chaos-rising-index");
if (!pb || !cr) { console.error("build-pbcr-title: PB / CR index not in data/indices.json"); process.exit(1); }

const mi = MONTHS.indexOf(mon) + 1;
const pick = (ix) => (ix.history || []).filter((r) => {
  const [, m, d] = r.date.split("-").map(Number);
  return m === mi && d === Number(day);
}).pop();
const rp = pick(pb), rc = pick(cr);
if (!rp || !rc) { console.error(`build-pbcr-title: no history row for ${mon} ${day}`); process.exit(1); }
const fx = (n) => Number(n).toFixed(2);
if (fx(rp.level) !== h1pb || fx(rc.level) !== h1cr) {
  console.error(`build-pbcr-title: H1 (${h1pb} / ${h1cr}) and data (${fx(rp.level)} / ${fx(rc.level)}) disagree for ${mon} ${day}; nothing written`);
  process.exit(1);
}

const title = `Pitch Black vs Chaos Rising Value: Index ${fx(rp.level)} vs ${fx(rc.level)} (${mon} ${day}) | ShopCardHub`;
const out = html.replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`);
if (CHECK) { if (out !== html) { console.error("build-pbcr-title: page title is stale"); process.exit(1); } console.log("build-pbcr-title: ok"); process.exit(0); }
if (out !== html) fs.writeFileSync(PAGE, out);
console.log(`build-pbcr-title: ${title}`);
