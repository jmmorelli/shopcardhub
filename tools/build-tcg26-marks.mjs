#!/usr/bin/env node
// build-tcg26-marks.mjs — the AH26 / CR26 / PB26 chase marks on /pokemon-tcg-2026, one date for the whole page
// (Build Loop, Dec 11 2026 · QUEUE Q-175 · Dec 12 key-page gate item 4 · LEDGER O-196 (3)).
//
// Why: the page's ten-card chase table, the three set blocks (price, stat cards, index levels), the rank prose, the hero
// stamp and the disclosure all carried a hand-kept Oct 19 read, and no tool owned any of it (only NAV/BUYSTRIP/SIGNUP/DEST/
// FOOTER). R49 (h): this tool owns those named lines between its own <!-- TCG26:<key> --> / <!-- /TCG26:<key> --> sub-markers
// and reads only data/indices.json (AH26, CR26 and PB26 basket rows and history). No figure is typed: every price is a basket
// mark (PriceCharting ungraded; the basket rows carry no sale count), every level is the index's newest history row, and the
// page prints the mark date beside them. The table is ranked by the tool; rank sentences are written from the same ranking.
//
// Table rows: a card that already has a row keeps its row HTML (eBay link, image, Track button) and only its rank, data-price
// and price cell move; a card new to the top ten gets a row cloned from an existing row of the same set (same EPN parameters
// and customid, only the card in the search words, image and labels change).
// Guards (throws, writes nothing): a basket row held, re-read or missing a price; the three indices' marks not on one date;
// an index's newest level on another date than its basket; a set with no row to clone from; a region marker missing.
//
// Usage: node tools/build-tcg26-marks.mjs [--check] [--init]
//   --init   wraps the current hand-kept lines in their sub-markers (one time; a key already wrapped is skipped)
//   --check  prints what would change, writes nothing
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const INIT = process.argv.includes("--init");
const PAGE = path.join(REPO, "pokemon-tcg-2026.html");

const MS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (d) => `${MS[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}`;
const long = (d) => `${short(d)}, ${d.slice(0, 4)}`;
const m2 = (v) => "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lvl = (v) => Number(v).toFixed(2);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/'/g, "&#39;").replace(/</g, "&lt;");
const NUMW = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

const SETS = {
  AH26: { set: "Ascended Heroes", total: "217", page: "/ascended-heroes-index" },
  CR26: { set: "Chaos Rising", total: "086", page: "/chaos-rising-index" },
  PB26: { set: "Pitch Black", total: "084", page: "/pitch-black-index" },
};
const rarityLong = (r) => (r === "MHR" ? "Mega Hyper Rare" : r);
const cardRef = (c) => (c.rarity === "MHR" ? `gold Mega Hyper Rare #${c.num}` : `${c.name} ${c.rarity} #${c.num}`);

// ---- data ----
const IDX = JSON.parse(fs.readFileSync(path.join(REPO, "data/indices.json"), "utf8"));
const cards = [];
const level = {};
for (const t of Object.keys(SETS)) {
  const ix = IDX[t];
  if (!ix) throw new Error(`${t}: not in data/indices.json`);
  const hist = (ix.history || []).filter((h) => h && h.kind !== "divisor" && h.level > 0);
  const last = hist[hist.length - 1];
  level[t] = { level: last.level, date: String(last.date).slice(0, 10) };
  for (const b of ix.basket || []) {
    if (b.ptHold || b.heldMove || b.reread) throw new Error(`${t} #${b.num}: held or re-read row; no clean mark`);
    if (!(b.price > 0)) continue;
    cards.push({ t, num: String(b.num), name: b.name, rarity: b.rarity, price: b.price, asOf: String(b.asOf).slice(0, 10) });
  }
}
cards.sort((a, b) => b.price - a.price);
const top = cards.slice(0, 10);
const D = top[0].asOf;
for (const c of cards) if (c.asOf !== D) throw new Error(`${c.t} #${c.num}: mark ${c.asOf} is not the page date ${D}`);
for (const t of Object.keys(SETS)) if (level[t].date !== D) throw new Error(`${t}: newest level ${level[t].date} is not the mark date ${D}`);
const bySet = (t) => cards.filter((c) => c.t === t);

// ---- page ----
let html = fs.readFileSync(PAGE, "utf8");
const O = (k) => `<!-- TCG26:${k} -->`;
const C = (k) => `<!-- /TCG26:${k} -->`;

if (INIT) {
  const wrap = (k, re) => {
    if (html.includes(O(k))) return;
    const m = html.match(re);
    if (!m) throw new Error(`--init: ${k} anchor not found`);
    html = html.replace(re, (s) => `${O(k)}${s}${C(k)}`);
  };
  wrap("INTRO", /On the Oct 19 read, the priciest chase card on our 2026 indices[^<]*?at \$772\.92\./);
  wrap("STAMP", /<span data-prices-updated="2026-10-19">[^<]*<\/span>/);
  wrap("TH", /<th>PriceCharting ungraded \(Oct 19\)<\/th>/);
  wrap("ROWS", /<tr><td><div class="roi-rank top">1<\/div>[\s\S]*?<\/tr>(?:\s*<tr><td><div class="roi-rank[^"]*">\d+<\/div>[\s\S]*?<\/tr>)*/);
  wrap("AH:PRICE", /<div class="price-label">Mega Gengar ex SIR #284[\s\S]*?AH26 index card, Oct 19, 2026<\/div>/);
  wrap("AH:STATS", /<div class="set-stat"><div class="set-stat-label">Pikachu ex #276<\/div>[\s\S]*?AH26 Index · Oct 19<\/div><div class="set-stat-value">71\.43<\/div><\/div>/);
  wrap("AH:BODY", /The 2026 special set, and home to seven of the ten priciest cards in the table above\./);
  wrap("CR:PRICE", /<div class="price-label">Mega Greninja ex MHR #122[\s\S]*?CR26 index card, Oct 19, 2026<\/div>/);
  wrap("CR:STATS", /<div class="set-stat"><div class="set-stat-label">Mega Greninja ex SIR #116<\/div>[\s\S]*?CR26 Index · Oct 19<\/div><div class="set-stat-value">37\.94<\/div><\/div>/);
  wrap("CR:BODY", /The CR26 index read 37\.94 on Oct 19, 2026 \(100 = May 2026, the release month\)\. On the Oct 19 read, the gold Mega Hyper Rare #122 priced above the Mega Greninja ex SIR #116;/);
  wrap("PB:PRICE", /<div class="price-label">Mega Darkrai ex SIR #116[\s\S]*?gold MHR #120 \$144\.50<\/div>/);
  wrap("PB:BODY", /The PB26 index read 61\.56 on Oct 19, 2026 \(100 = Jul 2026, the release month\)\. The gold Mega Hyper Rare #120 sits just under the SIR\./);
  wrap("DISC", /as our set indices read them on Oct 19, 2026\./);
  for (const t of ["AH26", "CR26", "PB26", "TH26"]) wrap(`TL:${t}`, new RegExp(`<div class="tl-price">${t} index [0-9.]+ · Oct 19</div>`));
}

const regions = {};
const setRegion = (k, body) => (regions[k] = body);
const getRegion = (k) => {
  const i = html.indexOf(O(k)), j = html.indexOf(C(k));
  if (i < 0 || j < i) throw new Error(`marker ${k} missing`);
  return html.slice(i + O(k).length, j);
};

// INTRO + STAMP + TH + DISC
const t1 = top[0];
setRegion("INTRO", `On the ${short(D)} read, the priciest card in our Ascended Heroes, Chaos Rising and Pitch Black chase indices was ${SETS[t1.t].set}&rsquo; ${esc(t1.name)} ${t1.rarity} #${t1.num}, at ${m2(t1.price)}.`);
setRegion("STAMP", `<span data-prices-updated="${D}">&#9679; Prices read ${long(D)}: PriceCharting ungraded values behind our AH26, CR26 and PB26 indices</span>`);
setRegion("TH", `<th>PriceCharting ungraded (${short(D)})</th>`);
setRegion("DISC", `as our set indices read them on ${long(D)}.`);

// ROWS
const oldRows = getRegion("ROWS").match(/<tr>[\s\S]*?<\/tr>/g) || [];
const rowKey = (row) => {
  const m = row.match(/alt="[^"]*#(\d+) — ([^"]+)"/);
  return m ? `${m[2]}#${m[1]}` : null;
};
const rowsBy = new Map(oldRows.map((r) => [rowKey(r), r]));
const ind = (getRegion("ROWS").match(/\n(\s*)<tr>/) || [, "          "])[1];
const newRows = top.map((c, i) => {
  const S = SETS[c.t];
  let row = rowsBy.get(`${S.set}#${c.num}`);
  if (!row) {
    const tpl = oldRows.find((r) => (rowKey(r) || "").startsWith(S.set + "#"));
    if (!tpl) throw new Error(`${c.t} #${c.num}: new to the top ten and no ${S.set} row to clone`);
    const old = tpl.match(/alt="([^"]*) #(\d+) — /);
    const oName = old[1], oNum = old[2];
    const enc = (s) => encodeURIComponent(s).replace(/'/g, "%27");
    row = tpl
      .replace(/_nkw=[^&]*/, `_nkw=${enc(`pokemon ${S.set.toLowerCase()} ${c.name} ${c.num}`)}`)
      .replace(new RegExp(`-${oNum}/small`), `-${c.num}/small`)
      .replaceAll(`${oName} #${oNum} — `, `${esc(c.name)} #${c.num} — `)
      .replace(/<span class="roi-name">[^<]*<\/span><span class="roi-sub">[^<]*<\/span>/, `<span class="roi-name">${esc(c.name)}</span><span class="roi-sub">${rarityLong(c.rarity)} · #${c.num}/${S.total}</span>`);
    if (!row.includes(`%20${c.num}&`) || !row.includes(`-${c.num}/small`)) throw new Error(`${c.t} #${c.num}: clone failed`);
  }
  return row
    .replace(/<div class="roi-rank[^"]*">\d+<\/div>/, `<div class="roi-rank${i < 2 ? " top" : ""}">${i + 1}</div>`)
    .replace(/data-price="[^"]*"/, `data-price="${c.price}"`)
    .replace(/<span class="roi-price">[^<]*<\/span><span class="roi-sub">[^<]*<\/span>/, `<span class="roi-price">${m2(c.price)}</span><span class="roi-sub">${c.t} index card · ${short(D)}</span>`);
});
setRegion("ROWS", newRows.join(`\n${ind}`));

// set blocks
const priceBlock = (t, extra = "", style = "") => {
  const [a] = bySet(t);
  return `<div class="price-label">${esc(a.name)} ${a.rarity} #${a.num} · PriceCharting ungraded</div>
          <div class="price-main"${style}>${m2(a.price)}</div>
          <div class="price-sub">${t} index card, ${long(D)}${extra}</div>`;
};
const stat = (label, value, cls = "") => `<div class="set-stat"><div class="set-stat-label">${label}</div><div class="set-stat-value${cls}">${value}</div></div>`;
const styleOf = (k) => (getRegion(k).match(/<div class="price-main"( style="[^"]*")?>/) || [])[1] || "";

const ah = bySet("AH26");
setRegion("AH:PRICE", priceBlock("AH26", "", styleOf("AH:PRICE")));
setRegion("AH:STATS", [stat(`${esc(ah[1].name)} #${ah[1].num}`, m2(ah[1].price), " gold"), stat(`${esc(ah[2].name)} #${ah[2].num}`, m2(ah[2].price), " gold"), stat(`AH26 Index · ${short(D)}`, lvl(level.AH26.level))].join("\n        "));
const ahIn = top.filter((c) => c.t === "AH26").length;
setRegion("AH:BODY", `The 2026 special set, and home to ${NUMW[ahIn]} of the ten priciest cards in the table above.`);

const cr = bySet("CR26");
setRegion("CR:PRICE", priceBlock("CR26", "", styleOf("CR:PRICE")));
setRegion("CR:STATS", [stat(`${esc(cr[1].name)} ${cr[1].rarity} #${cr[1].num}`, m2(cr[1].price), " gold"), stat(`CR26 Index · ${short(D)}`, lvl(level.CR26.level))].join("\n        "));
setRegion("CR:BODY", `The CR26 index read ${lvl(level.CR26.level)} on ${long(D)} (100 = May 2026, the release month). On the ${short(D)} read, the ${esc(cardRef(cr[0]))} priced above the ${esc(cardRef(cr[1]))};`);

const pb = bySet("PB26");
setRegion("PB:PRICE", priceBlock("PB26", ` · ${pb[1].rarity === "MHR" ? "gold MHR" : pb[1].rarity} #${pb[1].num} ${m2(pb[1].price)}`, styleOf("PB:PRICE")));
setRegion("PB:BODY", `The PB26 index read ${lvl(level.PB26.level)} on ${long(D)} (100 = Jul 2026, the release month). On the same read the ${esc(cardRef(pb[1]))} sits second, under the ${esc(cardRef(pb[0]))}.`);

// timeline levels (TH26 too; each prints its own newest level date)
for (const t of ["AH26", "CR26", "PB26", "TH26"]) {
  const h = (IDX[t].history || []).filter((x) => x && x.kind !== "divisor" && x.level > 0);
  const l = h[h.length - 1];
  setRegion(`TL:${t}`, `<div class="tl-price">${t} index ${lvl(l.level)} · ${short(String(l.date).slice(0, 10))}</div>`);
}

// write
let out = html;
let changed = 0;
for (const [k, body] of Object.entries(regions)) {
  const cur = (() => { const i = out.indexOf(O(k)), j = out.indexOf(C(k)); if (i < 0 || j < i) throw new Error(`marker ${k} missing`); return [i, j]; })();
  const before = out.slice(cur[0] + O(k).length, cur[1]);
  if (before !== body) changed++;
  out = out.slice(0, cur[0] + O(k).length) + body + out.slice(cur[1]);
}
if (CHECK) {
  console.log(`build-tcg26-marks: ${changed} region(s) would change · marks ${D}`);
} else {
  if (out !== fs.readFileSync(PAGE, "utf8")) fs.writeFileSync(PAGE, out);
  console.log(`build-tcg26-marks: ${changed} region(s) written · marks ${D} · top ${top.map((c) => `${c.t}#${c.num}`).join(" ")}`);
}
