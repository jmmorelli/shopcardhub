#!/usr/bin/env node
// build-pbcr-levels.mjs — Q-214 (Build Loop, Dec 18 2026; Indexing IX-22; CoS desk ruling Dec 17,
// claude/handoffs/cos-2026-12-17-desk-rows.md; LANE-RULES R49 (h)).
//
// Owns the PB26 / CR26 index levels and their mark date on /pitch-black-vs-chaos-rising, from
// data/indices.json only (never typed, R49 e). The mark is the newest date on which BOTH indices have a
// history row. It rewrites, and nothing else:
//   - the H1 em line "Index <PB> vs <CR> as of <Mon D>"
//   - og:title and the JSON-LD headline "— Index <PB> vs <CR> (<Mon D>)"
//   - meta / og description "Pitch Black's index is <PB> (…), Chaos Rising's <CR> (…) at the <Mon D> mark."
//   - the hero meta "Indices as of <Mon D>" and the two hero card labels
//   - the "about <n>% … about <m>%" lines (the same levels rounded to whole numbers) and their mark date
//   - the "<N> more marks landed after that read (<dates>); the headline uses <Mon D>." sentence
// Comparison prose that carries no level (the Oct 19 tables, week-by-week moves, chase comps) is left as written.
// Then it runs build-pbcr-title.mjs so <title> follows the H1.
// Refuses (writes nothing) if a pattern is missing, or if Pitch Black is no longer above Chaos Rising
// (the page's headline says Pitch Black has held value better).
// Usage: node tools/build-pbcr-levels.mjs [--check]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const PAGE = path.join(REPO, "pitch-black-vs-chaos-rising.html");
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const md = (iso) => { const [, m, d] = iso.split("-").map(Number); return `${MON[m - 1]} ${d}`; };
const WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const die = (m) => { console.error(`build-pbcr-levels: ${m}; nothing written`); process.exit(1); };

const idx = JSON.parse(fs.readFileSync(path.join(REPO, "data/indices.json"), "utf8"));
const list = Array.isArray(idx) ? idx : (idx.indices || Object.values(idx));
const pb = list.find((x) => x && x.page === "/pitch-black-index");
const cr = list.find((x) => x && x.page === "/chaos-rising-index");
if (!pb || !cr) die("PB / CR index not in data/indices.json");
const crBy = new Map((cr.history || []).map((r) => [r.date, r.level]));
const both = (pb.history || []).filter((r) => crBy.has(r.date) && r.level != null && crBy.get(r.date) != null);
if (!both.length) die("no date with both levels");
const last = both[both.length - 1];
const D = md(last.date), P = Number(last.level).toFixed(2), C = Number(crBy.get(last.date)).toFixed(2);
const Pp = Math.round(last.level), Cp = Math.round(crBy.get(last.date));
if (!(Number(last.level) > Number(crBy.get(last.date)))) die(`PB ${P} is not above CR ${C} on ${last.date}; the headline would be false`);

let h = fs.readFileSync(PAGE, "utf8");
const before = h;
const MD = "[A-Z][a-z]{2} \\d{1,2}";
const N = "[\\d.]+";
function sub(name, re, fn) {
  const n = (h.match(re) || []).length;
  if (!n) die(`pattern "${name}" not found`);
  h = h.replace(re, fn);
  return n;
}
const counts = {};
counts.h1 = sub("H1 em", new RegExp(`Index ${N} vs ${N} as of ${MD}</em>`, "g"), () => `Index ${P} vs ${C} as of ${D}</em>`);
counts.paren = sub("Index vs (date)", new RegExp(`Index ${N} vs ${N} \\(${MD}\\)`, "g"), () => `Index ${P} vs ${C} (${D})`);
counts.desc = sub("description levels", new RegExp(`Pitch Black's index is ${N} (\\(100 = [^)]*\\)), Chaos Rising's ${N} (\\(100 = [^)]*\\)) at the ${MD} mark\\.`, "g"),
  (_, a, b) => `Pitch Black's index is ${P} ${a}, Chaos Rising's ${C} ${b} at the ${D} mark.`);
counts.heroMeta = sub("hero meta", new RegExp(`Indices as of ${MD} \\(tables below`, "g"), () => `Indices as of ${D} (tables below`);
counts.cardPB = sub("PB card label", new RegExp(`index ${N} &middot; ${MD} &middot; 100 = Jul 2026`, "g"), () => `index ${P} &middot; ${D} &middot; 100 = Jul 2026`);
counts.cardCR = sub("CR card label", new RegExp(`Index ${N} &middot; ${MD} &middot; 100 = May 2026`, "g"), () => `Index ${C} &middot; ${D} &middot; 100 = May 2026`);
counts.held = sub("intro held line", new RegExp(`as of the ${MD} mark Pitch Black held about \\d+% of that against about \\d+% for Chaos Rising`, "g"),
  () => `as of the ${D} mark Pitch Black held about ${Pp}% of that against about ${Cp}% for Chaos Rising`);
counts.holds = sub("compare line", new RegExp(`On the ${MD} mark Pitch Black holds about \\d+% of its July value and Chaos Rising about \\d+% of its May value`, "g"),
  () => `On the ${D} mark Pitch Black holds about ${Pp}% of its July value and Chaos Rising about ${Cp}% of its May value`);
// marks after the Oct 19 table read, from the same history rows
const tableMark = "2026-10-19";
const after = both.filter((r) => r.date > tableMark).map((r) => md(r.date));
const cnt = WORDS[after.length] || String(after.length);
counts.more = sub("more marks sentence", new RegExp(`[A-Z][a-z]+ more marks landed after that read \\([^)]*\\); the headline uses ${MD}\\.`, "g"),
  () => `${cnt} more marks landed after that read (${after.join(", ")}); the headline uses ${D}.`);

if (CHECK) {
  if (h !== before) { console.error(`build-pbcr-levels: page levels are stale (want ${P} / ${C}, ${D})`); process.exit(1); }
  console.log("build-pbcr-levels: ok"); process.exit(0);
}
if (h !== before) fs.writeFileSync(PAGE, h);
console.log(`build-pbcr-levels: PB ${P} / CR ${C} at ${last.date} (${Pp}% / ${Cp}%) · ${JSON.stringify(counts)}`);
execFileSync(process.execPath, [path.join(REPO, "tools/build-pbcr-title.mjs")], { stdio: "inherit" });
