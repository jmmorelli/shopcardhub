#!/usr/bin/env node
// remark-indices.mjs — Monday STEP 3.6 weekly re-mark for the Pokémon set indices
// (PB26 / CR26 / AH26 / PRIS25 / DR25). Written Sep 7 2026 so the re-mark is a
// mechanical, repeatable step instead of an ad-hoc script each week.
//
// INPUT  --marks <file>   lines of  TICKER:num=price,num=price,...
//                         (PriceCharting console "used" = ungraded sold read, pulled
//                         via Chrome from /console/<set>?sort=highest-price&cursor=N)
//        --date YYYY-MM-DD (default today, local)
//        --dry             compute + print, write nothing
//
// WHAT IT DOES (per ticker, honoring data/indices.json _comment rules):
//   indices.json: basket[i].prevPrice/prevAsOf <- price/asOf (movers strip contract,
//                 Aug 31), price/asOf <- new mark; history += {date, level, ...}.
//                 base / inception / divisor / past history rows are NEVER touched.
//                 A card with no new mark carries its last mark (asOf stays old).
//   <page>.html:  level, levelchg (re-marked date + w/w), stats (top-2 weight,
//                 effective holdings, basket value, weight skew, since inception),
//                 the holdings table (prices, weights, since-launch %, as-of, re-ranked
//                 by price with rank/data-i/openPop renumbered), the TOTAL row, the
//                 holdings-as-of stamp, the ROC block, the CARDS popup array, the
//                 ticker strip (all live tickers), and data-prices-updated (STAMP RULE).
//
// It refuses to run if a ticker's page structure doesn't match (better to fail loudly
// than to ship a half-updated page).

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { holdIfUnconfirmed } from "./lib/move-guard.mjs";
import { createRequire } from "module";
const { stripChip } = createRequire(import.meta.url)("../js/plain-read.js");

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const DRY = args.includes("--dry");
// --bake (Sep 30 2026, the release-date rebase): re-bake every chase page from data/indices.json as it stands — no marks,
// no history row, indices.json untouched. The strip, level, levelchg, stats, table and CARDS all follow the file.
const BAKE = args.includes("--strip-only") || args.includes("--bake") || args.includes("--cap") || args.includes("--rebalance");   // --cap / --rebalance are retired (Oct 12 2026) and now just bake
// RETIRED Oct 12 2026 (Mo: "Change the cap now") — every index is uncapped, one copy of every card; see tools/uncap-indices.mjs.
// --cap / --rebalance are kept as aliases of --bake so the LANE-RULES cadence line keeps working; they reset no weights.
// History of the retired op — --rebalance (alias --cap; Oct 7 2026, Mo: "it should only be 25% of the index" + "the only time they can exceed the 25% cap
// is if they run up before a quarterly index rebalance … this is what ETFs do"): reset every chase basket's weights to the
// 25% single-card cap as a logged, level-neutral divisor adjustment (no marks, no history row), then re-bake the pages.
// Run it at the QUARTERLY REBALANCE — the first Monday of Jan/Apr/Jul/Oct, after that Monday's re-mark (LANE-RULES cadence).
// Weekly re-marks leave the weights alone, so a card that runs between rebalances can sit above 25% until the next one.
// --strip-only (Price Truth, Nov 17 2026; Pokémon KB P70): re-bake ONLY the ticker strip on the six chase pages from
// data/indices.json — nothing else on the page, no indices.json write, no chase strip / card-file passes. Called by
// tools/build-sector-index.mjs after every classic/sector bake, so a Monday or Thursday classic mark (19:30Z, after the
// chase re-mark) no longer leaves the chase pages' baked chips one to three marks behind for crawlers and JS-off readers.
const STRIP_ONLY = args.includes("--strip-only");
if (STRIP_ONLY && !args.includes("--bake")) args.push("--bake");
const CAPOP = false;   // retired Oct 12 2026 — see above
if (args.includes("--cap") || args.includes("--rebalance")) console.log("--cap/--rebalance: retired Oct 12 2026 (indices are uncapped) — baking only, no weights reset");
const marksFile = opt("--marks", BAKE || CAPOP ? "/dev/null" : null);
const DATE = opt("--date", new Date().toLocaleDateString("en-CA"));
if (!marksFile) { console.error("usage: node tools/remark-indices.mjs --marks marks.txt [--date YYYY-MM-DD] [--dry]"); process.exit(2); }

const POKE = ["PB26", "CR26", "AH26", "PRIS25", "DR25", "PF25"];  // PF25 added 2026-09-21 — first re-mark branch below
const idxPath = path.join(REPO, "data/indices.json");
const idx = JSON.parse(fs.readFileSync(idxPath, "utf8"));

// ---- parse marks ----
const marks = {};
for (const line of fs.readFileSync(marksFile, "utf8").split("\n")) {
  const t = line.trim(); if (!t || t.startsWith("#")) continue;
  const i = t.indexOf(":"); const k = t.slice(0, i); const rest = t.slice(i + 1);
  marks[k] = marks[k] || {};
  for (const kv of rest.split(",")) { const [n, p] = kv.split("="); if (n && p) marks[k][n.trim()] = +p; }
}

const mmdd = (d) => d.slice(5, 7) + "-" + d.slice(8, 10);
const mdy = (d) => d.slice(5, 7) + "/" + d.slice(8, 10) + "/" + d.slice(2, 4);
const money = (x) => "$" + x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pctTxt = (p, dec = 1) => (p >= 0 ? "▲ " : "▼ ") + Math.abs(p).toFixed(dec) + "%";
const signed = (p, dec = 2) => (p >= 0 ? "+" : "−") + Math.abs(p).toFixed(dec) + "%";
const clr = (p) => (p >= 0 ? "var(--gn)" : "var(--rd)");  // pages define --gn (not --grn) for green
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// ---- weights: one copy of every card (uncapped since Oct 12 2026); the cap code below is retired and unreachable (CAPOP = false) ----
const CAP = 0.25;   // historical constant, no longer applied
const wOf = (b) => (b.w == null ? 1 : b.w);
const bvOf = (basket) => +basket.reduce((a, b) => a + b.price * wOf(b), 0).toFixed(2);
function capWeights(basket) {
  basket.forEach((b) => { b.w = 1; });
  for (let it = 0; it < 200; it++) {
    let changed = false;
    const T = basket.reduce((a, b) => a + b.price * b.w, 0);
    for (const b of basket) { if ((b.price * b.w) / T > CAP + 1e-9) { b.w = +((CAP * T) / b.price).toFixed(6); changed = true; } }
    if (!changed) break;
  }
  basket.forEach((b) => { if (b.w >= 1) b.w = 1; });
}
// re-cap a ticker without moving its level: new divisor = new basket value / current level; logged
function recap(ix, k, why) {
  const before = ix.divisor;
  const bv0 = ix.basket.reduce((a, b) => a + b.price * wOf(b), 0);
  capWeights(ix.basket);
  const bv = bvOf(ix.basket);
  const bv1 = ix.basket.reduce((a, b) => a + b.price * b.w, 0);
  const after = +(before * (bv1 / bv0)).toFixed(6);   // level-neutral by construction (no rounding through the 2-dp level)
  ix.cap = CAP; ix.capRule = "25% single-card cap, reset at each quarterly rebalance (first Monday of Jan/Apr/Jul/Oct); weights drift with prices in between (Mo, Oct 7 2026)"; ix.reconstitution = { cadence: "quarterly rebalance, first Monday of Jan/Apr/Jul/Oct, after that Monday's re-mark; announced the Monday before", next: "2027-01-04" };
  if (Math.abs(after - before) > 1e-6) {
    ix.divisor = after;
    ix.divisorLog = ix.divisorLog || [];
    ix.divisorLog.push({ date: DATE, before, after, why });
  }
  return bv;
}

const summary = {};

// ---- 1) indices.json ----
for (const k of POKE) {
  const ix = idx[k]; const m = marks[k] || {};
  if (BAKE) {
    const h = ix.history, L = h[h.length - 1], P = h.length > 1 ? h[h.length - 2] : L;
    if (CAPOP) recap(ix, k, DATE === "2026-10-07" ? "CAP (Mo 2026-10-07): 25% single-card cap applied; weights reset, level unchanged." : "quarterly rebalance: weights reset to the 25% single-card cap; level unchanged.");
    const bv = bvOf(ix.basket);
    summary[k] = { level: L.level, prevLevel: P.level, wow: (L.level / P.level - 1) * 100, bv, remarked: 0, n: ix.basket.length, universe: ix.universe.length, date: L.date };
    continue;
  }
  const prevRow = ix.history[ix.history.length - 1];
  let bv = 0, remarked = 0;
  // MOVE-CONFIRMATION GUARD (Nov 3 2026, tools/lib/move-guard.mjs): the console figure carries no sales count, so a material
  // ≥ 50% move is held at the prior mark until the next weekly read lands within 20% of it (rule b).
  const gctx = { root: REPO, idx, ticker: k, today: DATE, window: null, bv: bvOf(ix.basket), log: console.log };
  for (const b of ix.basket) {
    const np = m[b.num];
    if (typeof np === "number" && isFinite(np) && np > 0 && holdIfUnconfirmed(b, { price: np, win: null, n: null }, gctx)) { remarked++; continue; }
    if (typeof np === "number" && isFinite(np) && np > 0) {
      delete b.heldMove;
      b.prevPrice = b.price; b.prevAsOf = b.asOf;
      b.price = np; b.asOf = DATE; remarked++;
    }
  }
  bv = bvOf(ix.basket);
  const level = +(bv / ix.divisor).toFixed(2);
  const wow = (level / prevRow.level - 1) * 100;
  if (ix.history.some((h) => h.date === DATE)) throw new Error(`${k}: history already has a ${DATE} row — refusing to double-mark.`);
  ix.history.push({ date: DATE, level, basketValue: bv, divisor: ix.divisor, priced: ix.basket.length, note: "weekly re-mark" });
  summary[k] = { level, prevLevel: prevRow.level, wow, bv, remarked, n: ix.basket.length, universe: ix.universe.length };
}
if (!BAKE && !CAPOP) idx.updated = DATE;

// ---- 2) pages ----
const stripHtml = () => {
  const chip = (t, href, on) => {
    const s = summary[t];
    return `<a class="chip${on ? " on" : ""}" href="${href}" style="text-decoration:none;"><b>${t}</b> <span style="color:var(--tx)">${s.level.toFixed(2)}</span> <span class="soon">${signed(s.wow, 1)} w/w</span></a>`;
  };
  return (active) => {
    // Page paths come from indices.json (x.page), like the sector loop below — the hardcoded map missed PF25 and
    // shipped href="undefined" on Sep 28 (audit-2026-09-28-3). A ticker with no page throws instead of linking /undefined.
    const pages = Object.fromEntries(POKE.map((t) => { const pg = idx[t] && idx[t].page; if (!pg) throw new Error(`indices.json: ${t} has no page`); return [t, pg]; }));
    let h = `<div class="strip">`;
    for (const t of POKE) h += chip(t, pages[t], t === active);
    // every other live ticker (sector-model set indices, the Bowman trio …) straight from indices.json — never hardcoded
    for (const t of Object.keys(idx)) {
      const x = idx[t]; if (!x || typeof x !== "object" || POKE.includes(t) || x.status !== "live" || !(x.history || []).length) continue;
      // iw-2026-10-03-1: a Mon/Thu ticker's "w/w" is vs the newest mark ≥ 5 days back (the badge rule), never the 3–4-day prior mark.
      // B121 / Retention C (Night Crew Nov 4 2026): the chip is js/plain-read.js's stripChip() — held marks excluded, divisor rows
      // skipped, a > 8-day window labelled "since <date>" — and the page re-reads it live on load, so a classic Thursday mark
      // no longer leaves Monday's chip standing until the next Monday bake.
      const inner = stripChip(t, x);
      if (inner) h += `<a class="chip" href="${x.page}" style="text-decoration:none;">${inner}</a>`;
    }
    h += `</div>`;
    return h;
  };
};
const strip = stripHtml();

const pageEdits = {};
for (const k of POKE) {
  const ix = idx[k]; const s = summary[k];
  const file = path.join(REPO, ix.page.replace(/^\//, "") + ".html");
  let html = fs.readFileSync(file, "utf8");
  const before = html;
  const must = (re, what) => { if (!re.test(html)) throw new Error(`${k}: page pattern not found: ${what}`); };
  const byNum = new Map(ix.basket.map((b) => [String(b.num), b]));

  // strip
  // The strip holds only <a> chips, so it ends at its FIRST </div>. (Sep 30 2026: the old /…?<\/div><\/div>/ ran past the
  // strip once the page's strip stopped sitting flush against its wrapper's close, and swallowed the hero + level block.)
  const STRIP = /<div class="strip">(?:(?!<\/div>)[\s\S])*<\/div>/;
  must(STRIP, "strip");
  html = html.replace(STRIP, () => strip(k));
  if (STRIP_ONLY) { if (html !== before) pageEdits[file] = html; continue; }

  // level + levelchg
  must(/<div class="level">[\d.]+<\/div>/, "level");
  html = html.replace(/<div class="level">[\d.]+<\/div>/, `<div class="level">${s.level.toFixed(2)}</div>`);
  // Two shapes: a page that has been re-marked before ("re-marked <date> · ▲ +x% w/w") and a page still at
  // inception ("marked <date> · w/w accrues from first re-mark" — PF25 shipped Sep 18 2026 in that shape and the
  // Monday lane could not mark it for a week because only the first shape was accepted).
  // Sep 30 2026 rebase: base 100 is the set's RELEASE month (or first reliable month), live marks since inception.
  // Accepts the old inception shapes and the new one; always writes the new one.
  const LEVELCHG = /<div class="levelchg"[^>]*>(?:base 100\.00 · inception|100 = [^·<]+ · live since) ([\d/]+) · (?:re-marked [\d/]+ · [▲▼] [+−-][\d.]+% w\/w|marked [\d/]+ · w\/w accrues from first re-mark)<\/div>/;
  must(LEVELCHG, "levelchg");
  const MD = s.date || DATE;
  const baseLbl = ix.baseDate ? `${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+ix.baseDate.slice(5, 7) - 1]} ${ix.baseDate.slice(0, 4)} (${ix.baseRule !== "release" ? "first reliable month" : String(ix.releaseDate || "").slice(0, 7) === ix.baseDate ? "release month" : "first month after release"})` : "inception";
  html = html.replace(LEVELCHG, (all, inc) =>
    `<div class="levelchg" data-prices-updated="${MD}">100 = ${baseLbl} · live since ${inc} · re-marked ${mdy(MD)} · ${s.wow >= 0 ? "▲" : "▼"} ${signed(s.wow, 1)} w/w</div>`);

  // method note: the divisor now moves at every capped mark (Oct 7 2026), so the printed figure follows the file
  html = html.replace(/(<b>INDEX LEVEL<\/b> — Σ\(sold mark × weight\) ÷ divisor \()[\d.]+\)/, (_, a) => `${a}${ix.divisor})`);
  // stats
  const w = ix.basket.map((b) => (b.price * wOf(b)) / s.bv);
  const sortedW = [...w].sort((a, b) => b - a);
  const top2 = (sortedW[0] + sortedW[1]) * 100;
  const hhi = w.reduce((a, x) => a + x * x, 0);
  const n = w.length, mean = 1 / n;
  const s2 = w.reduce((a, x) => a + (x - mean) ** 2, 0) / n, s3 = w.reduce((a, x) => a + (x - mean) ** 3, 0) / n;
  const skew = s3 / Math.pow(s2, 1.5);
  const sinceInc = (s.level / 100 - 1) * 100;
  // NOTE: replacement is a function so "$1,712.21" is never read as a capture-group reference
  // (Sep 7 bug: DR25 TOTAL row shipped as "<group 1>,712.21").
  const rep = (re, to, what) => { must(re, what); html = html.replace(re, (...m) => to.replace(/\$(\d)(?![\d,.])/g, (_, g) => m[+g] ?? "$" + g)); };
  rep(/<div class="k">Top 2 Weight<\/div><div class="v acc">[\d.]+%/, `<div class="k">Top 2 Weight</div><div class="v acc">${top2.toFixed(1)}%`, "top2");
  rep(/<div class="k">Effective Holdings<\/div><div class="v">[\d.]+/, `<div class="k">Effective Holdings</div><div class="v">${(1 / hhi).toFixed(1)}`, "eff");
  rep(/<div class="k">Basket Value<\/div><div class="v">\$[\d,]+/, `<div class="k">Basket Value</div><div class="v">$${Math.round(s.bv).toLocaleString("en-US")}`, "bv");
  rep(/<div class="k">Weight Skew<\/div><div class="v gold">[+−-][\d.]+/, `<div class="k">Weight Skew</div><div class="v gold">${skew >= 0 ? "+" : "−"}${Math.abs(skew).toFixed(2)}`, "skew");
  // At inception the cell is class "v" with a bare "0.00%" (PF25's Sep 18 template); after the first re-mark it is grn/rd.
  rep(/<div class="k">Since (?:Inception|Release|Base)<\/div><div class="v(?: (?:grn|rd))?">[+−-]?[\d.]+%/, `<div class="k">Since ${ix.baseRule === "release" ? "Release" : "Base"}</div><div class="v ${sinceInc >= 0 ? "grn" : "rd"}">${signed(sinceInc, 2)}`, "sinceInc");
  // Divisor stat: follows the file (Oct 12 2026 — DR25 had printed a Sep divisor for a month because nothing re-wrote this cell)
  if (/<div class="k">Divisor<\/div><div class="v">[\d.]+<\/div>/.test(html)) html = html.replace(/<div class="k">Divisor<\/div><div class="v">[\d.]+<\/div>/, `<div class="k">Divisor</div><div class="v">${ix.divisor}</div>`);
  // Column label: the per-card % is vs the RELEASE-MONTH price when the basket carries basePx (tools/base-prices.mjs,
  // Oct 12 2026), else the old "Since Launch" (vs the activation mark) stays until base prices are fetched.
  const hasBase = ix.basket.some((b) => b.basePx > 0);
  const colLbl = hasBase ? (ix.baseRule === "release" ? "Since Release" : "Since Base") : "Since Launch";
  html = html.replace(/<th>Since (?:Launch|Release|Base)<\/th>/, `<th>${colLbl}</th>`);

  // holdings table rows
  const rowRe = /<tr class="hrow" data-i="(\d+)"[^>]*>[\s\S]*?<\/tr>\n?/g;
  const blocks = [...html.matchAll(rowRe)];
  if (blocks.length !== ix.basket.length) throw new Error(`${k}: ${blocks.length} rows on page vs ${ix.basket.length} basket cards`);
  const rows = blocks.map((mm) => {
    let blk = mm[0];
    const numM = blk.match(/<span class="cn">#(\w+)\//); if (!numM) throw new Error(`${k}: row without #num`);
    const b = byNum.get(numM[1]); if (!b) throw new Error(`${k}: page row #${numM[1]} not in basket`);
    const cell = blk.match(/<td class="num">\$([\d,.]+)<\/td><td class="num wt">[\d.]+%<\/td><td class="num"(?: data-launch="([\d.]+)")?(?: data-base="([\d.]+)"(?: title="[^"]*")?)?>(<span[^>]*>[^<]*<\/span>)<\/td>/);
    if (!cell) throw new Error(`${k}: price cells not found for #${b.num}`);
    const oldPx = +cell[1].replace(/,/g, "");
    // Since Release (Oct 12 2026, Mo: the newer sets still read from our own inception) = vs the card's RELEASE-MONTH
    // PriceCharting price, basket[i].basePx (tools/base-prices.mjs) — the same series and month the index level is
    // chained to, so the column agrees with the headline "Since Release". Carried on the cell as data-base. A card with
    // no base-month price shows "—". Fallback when the basket has no basePx yet: the old Since Launch (vs the Aug 24
    // 2026 activation mark, data-launch — Sep 26 2026 fix: the cell-chained method drifted and, on PB26/CR26, inherited
    // a pre-launch ask base). No attribute → leave the cell.
    let launch = cell[4], launchAttr = "";
    if (hasBase) {
      if (b.basePx > 0) {
        const np = (b.price / b.basePx - 1) * 100;
        launch = Math.abs(np) < 0.05 ? `<span style="color:var(--dim)">0.0%</span>` : `<span style="color:${clr(np)}">${pctTxt(np)}</span>`;
        launchAttr = ` data-base="${b.basePx.toFixed(2)}" title="${money(b.basePx)} in ${b.basePxMonth || ix.baseDate} (PriceCharting month price) → ${money(b.price)}"`;
      } else {
        launch = `<span style="color:var(--dim)" title="no sold price in the base month">—</span>`;
      }
    } else {
      const base = cell[2] ? +cell[2] : null;
      if (base && base > 0) {
        const np = (b.price / base - 1) * 100;
        launch = Math.abs(np) < 0.05 ? `<span style="color:var(--dim)">0.0%</span>` : `<span style="color:${clr(np)}">${pctTxt(np)}</span>`;
        launchAttr = ` data-launch="${base.toFixed(2)}"`;
      }
    }
    const wt = ((b.price * wOf(b)) / s.bv) * 100;
    blk = blk.replace(cell[0], `<td class="num">${money(b.price)}</td><td class="num wt">${wt.toFixed(1)}%</td><td class="num"${launchAttr}>${launch}</td>`);
    if (!BAKE && b.asOf === DATE) blk = blk.replace(/<td class="num dim2">\d\d-\d\d<\/td>/, `<td class="num dim2">${mmdd(DATE)}</td>`);
    return { b, blk };
  });
  rows.sort((a, c) => c.b.price - a.b.price);
  const rebuilt = rows.map((r, i) => {
    let blk = r.blk;
    blk = blk.replace(/<tr class="hrow" data-i="\d+" style="[^"]*">/, `<tr class="hrow" data-i="${i}" style="${i < 5 ? "background:var(--p2);border-left:2px solid var(--iac);" : "border-left:2px solid transparent;"}">`);
    blk = blk.replace(/<td class="rk">\d+<\/td>/, `<td class="rk">${i + 1}</td>`);
    blk = blk.replace(/openPop\(\d+\)/, `openPop(${i})`);
    return blk;
  }).join("");
  const first = blocks[0].index, last = blocks[blocks.length - 1].index + blocks[blocks.length - 1][0].length;
  html = html.slice(0, first) + rebuilt + html.slice(last);

  // TOTAL row + holdings stamp
  rep(/(<td class="card" style="color:var\(--th\);font-weight:700;">TOTAL — ALL HOLDINGS<\/td><td><\/td><td class="num">)\$[\d,.]+/, `$1${money(s.bv)}`, "total row");
  rep(/\*Holdings as of \d\d\/\d\d\/\d\d/, `*Holdings as of ${mdy(s.date || DATE)}`, "holdings stamp");

  // ROC block. With base prices (Oct 12 2026) the block is rebuilt every bake as "Since Release — held vs slid": the three
  // cards that held best and the three that slid most vs their release-month PriceCharting price, ($base → $now), on the
  // same basis as the headline Since Release. Without base prices the old activation-window rows are carried forward.
  const ROC_BLOCK = /<div class="block"><h3>(?:Rate of Change — Since Launch|Since Release — [^<]*)<\/h3>\n[^\n]*\n<div style="font-family:var\(--fm\);font-size:9px;[^"]*">[^\n]*<\/div>\n<\/div>\n/;
  let rocN = 0;
  if (hasBase) {
    must(ROC_BLOCK, "ROC block");
    const based = ix.basket.filter((b) => b.basePx > 0 && b.price > 0).map((b) => ({ b, p: (b.price / b.basePx - 1) * 100 })).sort((a, c) => c.p - a.p);
    const row = (r) => `<div style="display:flex;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.05);"><span style="color:var(--th)">${r.b.name} ${r.b.rarity || ""} #${r.b.num}</span><span style="color:${clr(r.p)}">${pctTxt(r.p)} <span style="color:var(--dim);font-size:9px">(${money(r.b.basePx)} → ${money(r.b.price)})</span></span></div>`;
    const held = based.slice(0, 3), slid = based.slice(-3).reverse().filter((r) => !held.includes(r));
    rocN = held.length + slid.length;
    const upN = based.filter((r) => r.p >= 0).length;
    const bm = baseLbl.replace(/ \(.*$/, "");
    const blockHtml = `<div class="block"><h3>Since Release — held vs slid</h3>\n` +
      `<div style="font-family:var(--fm);font-size:11px;line-height:2;max-width:560px;"><div style="color:var(--dim);font-size:9px;letter-spacing:1px;text-transform:uppercase;">Held best</div>${held.map(row).join("")}<div style="color:var(--dim);font-size:9px;letter-spacing:1px;text-transform:uppercase;margin-top:6px;">Slid most</div>${slid.map(row).join("")}</div>\n` +
      `<div style="font-family:var(--fm);font-size:9px;color:var(--dim);margin-top:8px;">${upN} of ${based.length} basket cards ${upN === 1 ? "is" : "are"} above ${upN === 1 ? "its" : "their"} ${bm} price. Release-month price = PriceCharting's monthly ungraded price for the card; today's figure is the live sold mark (${mdy(s.date || DATE)}). Same basis as the index's Since Release.</div>\n</div>\n`;
    html = html.replace(ROC_BLOCK, () => blockHtml);
  }
  const rocRe = /<span style="color:var\(--th\)">([^<]+)<\/span><span style="color:var\(--(?:grn|gn|rd)\)">[▲▼] [\d.]+% <span style="color:var\(--dim\);font-size:9px">\(\$([\d,.]+) → \$[\d,.]+\)<\/span><\/span>/g;
  if (!hasBase) html = html.replace(rocRe, (all, label, from) => {
    const cand = ix.basket.filter((b) => (b.name + " " + b.rarity) === label);
    if (cand.length !== 1) throw new Error(`${k}: ROC label '${label}' matches ${cand.length} basket cards`);
    const b = cand[0]; const f = +from.replace(/,/g, ""); const p = (b.price / f - 1) * 100; rocN++;
    return `<span style="color:var(--th)">${label}</span><span style="color:${clr(p)}">${pctTxt(p)} <span style="color:var(--dim);font-size:9px">($${from} → $${b.price.toFixed(2)})</span></span>`;
  });

  // hero caption weight (only PB26 prints one)
  html = html.replace(/(<figcaption class="hero-card-cap">#1 constituent &middot; <b>[^<]*<\/b> &middot; )[\d.]+% of the index/, `$1${(sortedW[0] * 100).toFixed(1)}% of the index`);

  // CARDS popup array
  const cm = html.match(/var CARDS = (\[[\s\S]*?\]);\n/);
  if (!cm) throw new Error(`${k}: CARDS array not found`);
  const cards = JSON.parse(cm[1]);
  if (cards.length !== ix.basket.length) throw new Error(`${k}: CARDS ${cards.length} vs basket ${ix.basket.length}`);
  for (const c of cards) {
    const num = (c.num.match(/#(\w+)\//) || [])[1]; const b = byNum.get(num);
    if (!b) throw new Error(`${k}: CARDS entry ${c.num} not in basket`);
    c.px = b.price; c.wt = +(((b.price * wOf(b)) / s.bv) * 100).toFixed(1); c.asof = b.asOf;
  }
  cards.sort((a, c) => c.px - a.px);
  html = html.replace(cm[0], `var CARDS = ${JSON.stringify(cards)};\n`);

  // top constituent check (hero image is hand-picked; flag if #1 changed)
  const top = rows[0].b; const heroM = before.match(/hero-card-cap">(?:#1 constituent|Top constituent[^<]*) &middot; <b>([^<]*)<\/b>/);
  summary[k].top = `${top.name} ${top.rarity} #${top.num}`; summary[k].hero = heroM ? heroM[1] : "?";
  summary[k].rocRows = rocN; summary[k].top2 = top2; summary[k].eff = 1 / hhi; summary[k].skew = skew;
  pageEdits[file] = html;
}

if (STRIP_ONLY) {
  if (!DRY) for (const [f, h] of Object.entries(pageEdits)) fs.writeFileSync(f, h);
  console.log(`chase-page ticker strips: ${Object.keys(pageEdits).length} page(s) re-baked from data/indices.json${DRY ? " (dry run)" : ""}`);
  process.exit(0);
}
// ---- report ----
for (const k of POKE) {
  const s = summary[k];
  console.log(`${k}: ${s.prevLevel.toFixed(2)} -> ${s.level.toFixed(2)} (${signed(s.wow, 2)} w/w) basket $${s.bv.toFixed(2)} re-marked ${s.remarked}/${s.n} (universe ${s.universe}) top2 ${s.top2.toFixed(1)}% eff ${s.eff.toFixed(1)} skew ${s.skew.toFixed(2)} ROC rows ${s.rocRows} | #1 ${s.top}${s.hero && !s.hero.startsWith(s.top.split(" #")[0]) ? "  ** HERO IMAGE IS " + s.hero + " — check **" : ""}`);
}
if (DRY) { console.log("(dry run — nothing written)"); process.exit(0); }
if (!BAKE || CAPOP) fs.writeFileSync(idxPath, JSON.stringify(idx, null, 1));
for (const [f, h] of Object.entries(pageEdits)) fs.writeFileSync(f, h);
console.log(`written: data/indices.json + ${Object.keys(pageEdits).length} pages (${DATE})`);
// The CHASE strip (tools/build-chase-strip.mjs, Sep 26 2026) is baked from each page's CARDS array — re-bake it so the
// served HTML matches the new marks (the strip's inline script also re-reads CARDS on load, so this is for crawlers).
try { const { execFileSync } = await import("node:child_process"); console.log(execFileSync("node", [path.join(REPO, "tools/build-chase-strip.mjs")], { encoding: "utf8" }).trim()); } catch (e) { console.warn("chase strip re-bake failed: " + (e.message || e)); }
// Card files + card search (Oct 4 2026, build E): the chase cards' /card pages and search rows carry the index's raw mark,
// so they are rewritten from the new marks in the same run (tools/build-chase-cards.mjs; offline, never blocks the re-mark).
try { const { writeChaseCards } = await import("./build-chase-cards.mjs"); const n = writeChaseCards(REPO); console.log(`chase card files: ${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(" · ")}`); } catch (e) { console.warn("chase card files failed: " + (e.message || e)); }
// Static card shells (Q-119, LEDGER O-132, Nov 30 2026): the /card-* shells bake each card's raw mark from data/cards,
// which writeChaseCards just rewrote. Re-bake them here so every run of the re-mark (the Monday price lane, the Ship
// Desk's replay of its recipe) leaves 0 shells one mark behind (Price Truth sweep [9]); the nightly and classic workflows
// already run the same command (Q-076). --keep-robots: pages already on disk only, robots unchanged, no new URL.
// Tooling only, no figure; warn-only, never blocks the re-mark.
try { const { execFileSync } = await import("node:child_process"); const out = execFileSync("node", [path.join(REPO, "tools/build-card-template.mjs"), "--keep-robots"], { encoding: "utf8" }).trim().split("\n").pop(); console.log(`card shells: ${out}`); } catch (e) { console.warn("card shells re-bake failed (run node tools/build-card-template.mjs --keep-robots): " + (e.message || e)); }
