#!/usr/bin/env node
// tools/price-truth/sweep.mjs — the PRICE TRUTH DESK's daily sweep (charter: Project doc claude/agents/price-truth/CHARTER.md).
// Goal: live wrong-money signals = 0. A wrong-money signal is a price, mark, graded cell, multiple, "cheaper at / below the
// mark / deal" label or "biggest move" on the site that the evidence does not support.
//
// Deterministic, read-only, no network: run it against a fresh clone of main (cwd = repo root, or --root <dir>). It reads the
// same data files the pages render from and runs the eight checks of the Nov 3 2026 first sweep (SWEEP-SCRIPTS.md c1–c5b,
// generalised to the guards that shipped since — ladder-guard `held`, move-guard `heldMove`, tcg-pull stale/high/name guards):
//   1 one-card moves · 2 1st Edition vs Unlimited · 3 graded inversions + medians on < 3 sales · 4 thin marks narrated as
//   "recent sales" · 5 shop-price residuals · 6 raw vs TCGplayer / PriceCharting > 2x · 7 placeholders (R35) · 8 deals /
//   auctions > 40% under the mark · 9 static card-page shells baked behind the data (Nov 14 2026).
// Each finding is rated: RED = a visitor would act on a wrong number (fix today) · AMBER = misleading · GREEN = cosmetic.
// Prints the counts and the worst examples per check; --json <file> writes every finding. Exit code 1 when any RED is found,
// 0 otherwise (2 on a read error).
//
// Usage: node tools/price-truth/sweep.mjs [--root <repo>] [--json <out.json>] [--top N] [--quiet]
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const ROOT = path.resolve(opt("--root", process.cwd()));
const OUT = opt("--json", null);
const TOP = +opt("--top", 6);
const QUIET = args.includes("--quiet");
const R = "RED", A = "AMBER", G = "GREEN";

const rd = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const has = (p) => fs.existsSync(path.join(ROOT, p));
const r2 = (v) => (v == null ? v : Math.round(v * 100) / 100);
const figOf = (x) => (x && !x.held ? (x.m != null ? x.m : null) : null);   // a printed graded median (held cells print nothing)

const findings = [];
const add = (check, sev, id, msg, data = {}) => findings.push({ check, sev, id, msg, ...data });

// ---------------- load ----------------
let IDX, CARDS = {}, BYID = new Map(), G_ = {}, H = {}, TCG = {};
try {
  IDX = rd("data/indices.json");
  for (const f of fs.readdirSync(path.join(ROOT, "data/cards"))) {
    if (!f.endsWith(".json")) continue;
    const tk = f.slice(0, -5);
    if (tk.startsWith("g-")) { G_[tk.slice(2)] = rd(`data/cards/${f}`); continue; }
    if (tk.startsWith("h-")) { try { H[tk.slice(2)] = rd(`data/cards/${f}`); } catch (e) { } continue; }
    const C = rd(`data/cards/${f}`); if (!Array.isArray(C.cards)) continue;
    CARDS[tk] = C; for (const c of C.cards) BYID.set(c.id, { c, C, tk });
  }
  if (has("data/tcg")) for (const f of fs.readdirSync(path.join(ROOT, "data/tcg"))) if (f.endsWith(".json")) TCG[f.slice(0, -5)] = rd(`data/tcg/${f}`);
} catch (e) { console.error("sweep: read error:", e.message); process.exit(2); }

// PriceCharting monthly ungraded for a card (h-<tk>.json), latest month within 75 days of the read; context only.
function pcRaw(tk, key, asOf) {
  const h = H[tk]; if (!h) return null;
  const rows = (h.cards && h.cards[key]) || h[key];
  if (!Array.isArray(rows)) return null;
  const r = rows.filter((x) => Array.isArray(x) && x[1] > 0).pop();
  if (!r) return null;
  if (asOf && (Date.parse(asOf) - Date.parse(r[0] + "-01")) / 864e5 > 75) return null;
  return r[1];
}

// Check-6 exemptions, each with the verifier's evidence and an expiry (the next ladder read refreshes the h-file).
const PC6_SKIP = {
  "tr00-5": { until: "2026-11-23", why: "h-file Oct month $55 is stale; PriceCharting Nov 14: Dark Dragonite #5 $129.92, [Holo] #5 $107.25 ungraded; Holo #5 eBay sales Oct 19-Nov 12 median ~$106-130 (verifier Nov 13)" },
  "aq03-149": { until: "2026-11-24", why: "h-file Nov partial month $936.89 is an outlier (PC Oct $3,113.64); raw eBay sold Oct 18-Nov 17: 12 sales $1,621-$6,898, median ~$2,600; Nov sales median ~$2,114 (drifting lower, watch) (verifier Nov 17)" },
};

// ---------------- 1 · one-card moves ----------------
// A card that moved > 50% on fewer than 5 sales and drives > 50% of its index's last move. RED when the new mark is also
// outside 0.5–2x PriceCharting's monthly ungraded value (unsupported by the reference); AMBER otherwise. Cards the move-guard
// holds (heldMove) carry price = prevPrice and never show here.
function moves(label, page, basket, div, tk) {
  const contrib = [];
  for (const x of basket) {
    const w = x.w == null ? 1 : x.w || 0, p = x.price, pp = x.prevPrice;
    if (p == null || pp == null || !(pp > 0) || x.heldMove) continue;
    contrib.push([x, ((p - pp) * w) / div]);
  }
  const tot = contrib.reduce((s, [, c]) => s + c, 0);
  for (const [x, c] of contrib) {
    const chg = x.price / x.prevPrice - 1, n = x.n30, share = tot ? c / tot : 0;
    if (Math.abs(chg) > 0.5 && (n == null || n < 5) && share > 0.5) {
      const pc = pcRaw(tk.toLowerCase(), String(x.key || x.num), x.asOf);
      const off = pc ? x.price / pc : null;
      const sev = off != null && (off > 2 || off < 0.5) ? R : A;
      add(1, sev, `${label}#${x.num}`, `${x.name} #${x.num} ${x.prevPrice}→${x.price} (${(chg * 100).toFixed(0)}%, n${n ?? "?"}) = ${(share * 100).toFixed(0)}% of ${label}'s move${pc ? `; PC ${pc} (${off.toFixed(2)}x)` : ""}`, { page });
    }
  }
}
for (const [tk, v] of Object.entries(IDX)) {
  if (!v || typeof v !== "object" || !Array.isArray(v.basket) || !v.divisor || v.status === "retired") continue;
  moves(tk, v.page, v.basket, v.divisor, tk);
  for (const [sk, sv] of Object.entries(v.sub || {})) if (sv && Array.isArray(sv.basket) && sv.divisor) moves(`${tk}.${sk}`, v.page, sv.basket, sv.divisor, tk);
}

// 1b · corrections narrated as moves (Nov 5 2026; IW iw-2026-11-05-2 class): a ±50% material move whose PRIOR mark sat outside
// 1.5x of PriceCharting's ungraded value and whose NEW mark sits inside it is the mark catching up, not the card moving. The
// re-read tag (tools/lib/move-guard.mjs rereadOf / tagReread, written at save/bake) keeps it out of the home movers and the plain
// read. RED when such a row carries no reread tag (it would be narrated as a "biggest move"); GREEN per tagged row.
{
  const { rereadOf } = await import(path.join(ROOT, "tools/lib/move-guard.mjs"));
  for (const [tk, v] of Object.entries(IDX)) {
    if (!v || typeof v !== "object" || !Array.isArray(v.basket) || v.status !== "live") continue;
    for (const b of v.basket) {
      const t = rereadOf(ROOT, v.ticker || tk, b); if (!t) continue;
      if (b.reread) add(1, G, `reread-${tk}#${b.num}`, `${tk} ${b.name} #${b.num} $${b.prevPrice}→$${b.price} tagged re-read (prior outside 1.5x of PC $${t.pc} ${t.pcMonth}); not narrated`, { page: v.page });
      else add(1, R, `reread-${tk}#${b.num}`, `${tk} ${b.name} #${b.num} $${b.prevPrice}→$${b.price} is a correction (prior outside 1.5x of PC $${t.pc} ${t.pcMonth}) with no reread tag — narrated as a move`, { page: v.page });
    }
  }
}

// ---------------- 2 · 1st Edition vs Unlimited ----------------
const PAIRS = [["bs1e", "bs99"], ["ju1e", "ju99"], ["fo1e", "fo99"], ["tr1e", "tr00"], ["ng1e", "ng00"], ["ndc1e", "ndc01"], ["nr1e", "nr01"], ["nd1e", "nd02"], ["bssl", "bs99"]];
let pairsCompared = 0;
for (const [a, b] of PAIRS) {
  if (!CARDS[a] || !CARDS[b]) continue;
  const bm = new Map(CARDS[b].cards.map((x) => [x.num, x]));
  for (const x of CARDS[a].cards) {
    const y = bm.get(x.num);
    if (!y || x.raw == null || y.raw == null || x.screened || y.screened || x.ptHold || y.ptHold) continue;   // ptHold: the raw prints "being re-read" (Nov 20)
    pairsCompared++;
    const r = x.raw / y.raw;
    if (r < 1) add(2, x.raw >= 20 ? A : G, x.id, `${a.toUpperCase()} ${x.name} #${x.num} $${x.raw} (n${x.n30}) below ${b.toUpperCase()} $${y.raw} (n${y.n30}) — ${r.toFixed(2)}x`, { page: CARDS[a].page });
    else if (a !== "bssl" && (x.holo || y.holo) && r < 1.5 && x.raw >= 50) add(2, G, x.id, `${a.toUpperCase()} holo ${x.name} #${x.num} only ${r.toFixed(2)}x Unlimited ($${x.raw} n${x.n30} vs $${y.raw})`, { page: CARDS[a].page });
  }
}

// ---------------- 3 · graded inversions + medians on < 3 sales ----------------
// On the printed figures only (held cells print "No verified sale"). The card page prints a median only at n >= 3
// (js/card-page.js), desks and should-i-grade the same; the GSTAR board prints its own cells (data/grails.json).
let gradedCells = 0, n2Stored = 0;
for (const [tk, Gf] of Object.entries(G_)) {
  const C = CARDS[tk]; if (!C || !Gf.cards) continue;
  const cm = new Map(C.cards.map((x) => [String(x.key ?? x.num), x]));
  for (const [k, g] of Object.entries(Gf.cards)) {
    const c = cm.get(String(k)) || {}; const raw = c.raw;
    const pr = (cell) => { const v = figOf(cell); return v != null && cell.n >= 3 ? v : null; };   // printed on the card page
    for (const lab of ["psa9", "psa10", "tag10"]) { const x = g[lab]; if (x && x.m != null) { gradedCells++; if (!x.held && (x.n || 0) < 3) n2Stored++; } }
    const p9 = pr(g.psa9), p10 = pr(g.psa10), t10 = pr(g.tag10);
    const id = c.id || `${tk}-${k}`, nm = `${tk.toUpperCase()} ${c.name || k} #${c.num || k}`;
    if (p9 && p10 && p10 < p9) add(3, R, id, `${nm} PSA 10 $${p10} < PSA 9 $${p9} (both printed)`, { page: C.page });
    if (p9 && t10 && t10 < p9) add(3, R, id, `${nm} TAG 10 $${t10} < PSA 9 $${p9} (both printed)`, { page: C.page });
    if (p10 && raw && p10 < raw) add(3, R, id, `${nm} PSA 10 $${p10} < raw $${raw}`, { page: C.page });
    if (p9 && raw && p9 < raw) add(3, raw >= 50 && p9 < 0.75 * raw ? A : G, id, `${nm} PSA 9 $${p9} < raw $${raw}`, { page: C.page });
    // > 15x PSA 9: the ladder guard exempts a cell PriceCharting corroborates in two different monthly reads (ladder-guard a-15x);
    // such a cell is a WOTC/promo premium, not a leak (GREEN). A flat identical PriceCharting figure is no corroboration (AMBER).
    const pc15 = (() => { const hr = H[tk] && ((H[tk].cards && H[tk].cards[k]) || H[tk][k]); if (!Array.isArray(hr)) return false;
      const r10 = hr.filter((x) => Array.isArray(x) && x[3] > 0); if (r10.length < 2) return false;
      const a = r10[r10.length - 1][3], b = r10[r10.length - 2][3];
      return a !== b && p10 / a >= 0.5 && p10 / a <= 2 && p10 / b >= 0.5 && p10 / b <= 2; })();
    if (p10 && p9 && p9 >= 20 && p10 > 15 * p9) add(3, pc15 ? G : A, id, `${nm} PSA 10 $${p10} = ${(p10 / p9).toFixed(0)}x PSA 9 $${p9}`, { page: C.page });
    // a printed cell on a read > 10 days old in a set whose index fell > 10% since (ladder-guard.mjs STALE, CoS ADOPT Nov 9 2026;
    // TH26 Charizard #4 PSA 10 $2,017.43 "Oct 26" vs a $927 market) — age read against indices.updated, so the sweep stays deterministic
    if (p9 || p10 || t10) {
      const asOf = g.asOf || Gf.day, day = Date.parse(String((IDX && IDX.updated) || "").slice(0, 10)), h = IDX && IDX[tk.toUpperCase()] && IDX[tk.toUpperCase()].history;
      if (asOf && Number.isFinite(day) && (day - Date.parse(asOf)) / 864e5 > 10 && Array.isArray(h) && h.length) {
        const b = h.filter((e) => e && e.date <= asOf && e.level > 0), last = h[h.length - 1];
        if (b.length && last.level > 0 && last.level / b[b.length - 1].level - 1 < -0.10) add(3, R, id, `${nm} graded cell read ${asOf} printed while ${tk.toUpperCase()} fell ${((1 - last.level / b[b.length - 1].level) * 100).toFixed(1)}% since (PSA 10 ${p10 ? "$" + p10 : "—"})`, { page: C.page });
      }
    }
  }
}
// (d') any printed graded cell on a read > 21 days old (ladder-guard.mjs STALE_AGE, CoS ruling Nov 11 2026; Price Truth Nov 12).
// From Tue Nov 17 2026 the client mirrors hide them on card pages / should-i-grade / checklists, but the static builders (desks,
// coverage pages) print what the g-file holds until `build-card-ladder.mjs --guard` + regen runs: RED per ticker from Nov 17,
// AMBER (one line per ticker, dated, the ruling's lead time) before. Age read against indices.updated, like (d).
{
  const day = String((IDX && IDX.updated) || "").slice(0, 10), dms = Date.parse(day);
  for (const [tk, Gf] of Object.entries(G_)) {
    const C = CARDS[tk]; if (!C || !Gf.cards || !Number.isFinite(dms)) continue;
    let n = 0, oldest = null;
    // Price Truth Nov 16 (verifier): a g-file key with no row in data/cards/<tk>.json (HF19 Metagross GX #157a, left out of
    // the universe on purpose) has no card page or table row, so its cells print nowhere and are not counted.
    const shown = new Set((C.cards || []).map((c) => String(c.key != null ? c.key : c.num)));
    for (const [k, g] of Object.entries(Gf.cards)) {
      if (!shown.has(String(k))) continue;
      const asOf = String(g.asOf || Gf.day || "").slice(0, 10); if (!asOf || (dms - Date.parse(asOf)) / 864e5 <= 21) continue;
      for (const lab of ["psa9", "psa10", "tag10"]) { const x = g[lab]; if (x && !x.held && ((x.m != null && x.n >= 3) || x.last)) { n++; if (!oldest || asOf < oldest) oldest = asOf; } }
    }
    if (n) add(3, day >= "2026-11-17" ? R : A, `d-age-${tk}`, `${tk.toUpperCase()}: ${n} graded cell(s) printed on a read more than 21 days old (oldest ${oldest}) — rule (d') holds them from Nov 17`, { page: C.page, n });
  }
}
// GSTAR board: build-grails.mjs gcell() prints any non-held median; R18 needs >= 3 dated sales for a median
if (has("data/grails.json")) {
  const GR = rd("data/grails.json");
  for (const c of GR.cards || []) {
    const p9 = figOf(c.psa9) ?? (c.psa9 && !c.psa9.held && c.psa9.last ? c.psa9.last.p : null);
    const p10 = figOf(c.psa10) ?? (c.psa10 && !c.psa10.held && c.psa10.last ? c.psa10.last.p : null);
    if (p9 && p10 && p10 < p9) add(3, R, `gstar-${c.key}`, `GSTAR ${c.label} PSA 10 $${p10} < PSA 9 $${p9}`, { page: "/gold-star-index" });
  }
}

// GSTAR page as baked: a graded cell labelled "N sales · <window>" with N < 3 is a median on fewer than 3 sales (R18)
if (has("gold-star-index.html")) {
  const t = fs.readFileSync(path.join(ROOT, "gold-star-index.html"), "utf8");
  const re = /\$([\d,]+)<small>([12]) sales · (\d+d)<\/small>/g; let m;
  while ((m = re.exec(t))) add(3, A, `gstar-n${m[2]}-${m[1]}`, `/gold-star-index prints a graded median $${m[1]} on ${m[2]} sales (${m[3]}) — R18 needs 3`, { page: "/gold-star-index" });
}

// ---------------- 4 · thin marks narrated as "recent sales" ----------------
// The sector page's chase strip prints its top 3 cards as "recent sales" under "a median of recent dated sales (not one
// sale)" (tools/build-sector-index.mjs), and the plain read names the top card "on recent sales". A top-3 card marked on
// fewer than 3 sales there is a thin mark narrated as a market price → RED. Other thin rows are disclosed in the table
// ("thin · N sales") → AMBER count only.
let thinRows = 0;
for (const [tk, v] of Object.entries(IDX)) {
  if (!v || !Array.isArray(v.basket) || v.model !== "sector" || v.status === "retired") continue;
  const top3 = v.basket.filter((b) => b.price != null && (b.w == null || b.w > 0)).sort((a, b) => b.price - a.price).slice(0, 3);
  // Nov 24 2026: RED only when the page actually narrates the thin card as "recent sales"; a strip cell that discloses
  // "thin · N sales" (tools/build-sector-index.mjs chaseBasis) is AMBER, like the table.
  let html = ""; try { html = fs.readFileSync(path.join(ROOT, String(v.page || "").replace(/^\//, "") + ".html"), "utf8"); } catch (e) { html = ""; }
  for (const b of top3) if (b.n30 != null && b.n30 < 3) {
    const esc = String(b.name).replace(/&/g, "&amp;").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const cell = new RegExp(`<span class="cn">${esc} #${String(b.num).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^]*?</small>`).exec(html);
    const narrated = !cell || /recent sales/.test(cell[0]);
    // Dec 10 2026: a ptHold row prints "raw mark being re-read" and no number in the strip → GREEN with its expiry, never hidden.
    if (b.ptHold && cell && /being re-read/.test(cell[0])) { add(4, G, `${tk}#${b.num}-held`, `${tk} strip: ${b.name} #${b.num} raw held (ptHold) until ${b.ptHold.until}, prints "being re-read"`, { page: v.page }); continue; }
    if (narrated) add(4, R, `${tk}#${b.num}`, `${tk} strip/plain read: ${b.name} #${b.num} $${b.price} narrated as "recent sales" on ${b.n30} sale(s)`, { page: v.page });
    else add(4, A, `${tk}#${b.num}-thin`, `${tk} strip: ${b.name} #${b.num} $${b.price} on ${b.n30} sale(s), disclosed "thin" in the strip`, { page: v.page });
  }
}
// Classic Collection reprints (CEL21 / TH26) printed without the reprint label (KB GAPS P42): the strip/table/plain read must say
// "Classic Collection reprint" (tools/lib/classic-collection.mjs sets cc:true). RED when a top-3 card is an unlabelled reprint.
try {
  const { isClassicCollection } = await import(path.join(ROOT, "tools/lib/classic-collection.mjs"));
  for (const tk of ["CEL21", "TH26"]) {
    const v = IDX[tk]; if (!v || !Array.isArray(v.basket)) continue;
    const top3 = v.basket.filter((b) => b.price != null && (b.w == null || b.w > 0)).sort((a, b) => b.price - a.price).slice(0, 3);
    for (const b of v.basket) if (isClassicCollection(tk, b.num, b.name) && !b.cc) add(4, top3.includes(b) ? R : A, `${tk}#${b.num}`, `${tk} ${b.name} #${b.num} $${b.price} is a Classic Collection reprint printed without the label`, { page: v.page });
  }
} catch (e) { add(4, A, "cc-lib", `classic-collection check skipped: ${e.message}`); }
for (const [tk, C] of Object.entries(CARDS)) {
  if (C.kind === "chase") continue;
  for (const c of C.cards) { const n = c.wn ?? c.n30; if (c.raw != null && !c.screened && n != null && n < 3) thinRows++; }
}
if (thinRows) add(4, A, "thin-rows", `${thinRows} sector rows marked on fewer than 3 sales (disclosed "thin · N sales" in the table)`);

// ---------------- 5 · shop-price residuals (data/tcg) ----------------
const VINT = new Set(["bs99", "bssl", "bs1e", "ju99", "ju1e", "fo99", "fo1e", "tr00", "tr1e", "ng00", "ng1e", "ndc01", "ndc1e", "nr01", "nr1e", "nd02", "nd1e", "aq03", "sk03"]);
let tcgMarks = 0;
for (const [tk, T] of Object.entries(TCG)) {
  const vint = VINT.has(tk) || !!(T.summary && T.summary.vintage);
  const pids = new Map(), vhi = { hi: [], lo: [] };
  for (const [cid, x] of Object.entries(T.marks || {})) {
    tcgMarks++;
    const c = (BYID.get(cid) || {}).c || {};
    const { m, lo, s, d } = x;
    if (x.pid != null) { if (!pids.has(x.pid)) pids.set(x.pid, []); pids.get(x.pid).push(cid); }
    if (m > 0 && lo > 0 && lo > 1.25 * m) add(5, R, cid, `${tk.toUpperCase()} ${c.name || cid}: shop $${m} but cheapest listing $${lo} (unbuyable)`, { page: (BYID.get(cid) || {}).C?.page });
    if (!vint && m >= 5 && lo > 0 && m > 1.75 * lo && (!(s > 0) || m > 1.75 * s)) add(5, R, cid, `${tk.toUpperCase()} ${c.name || cid}: shop $${m} > 1.75x cheapest $${lo} and sold $${s}`);
    if (!vint && d != null && d <= -0.03 && Math.abs(d) <= 0.6 && lo > 0 && s > 0 && lo >= s) add(5, R, cid, `${tk.toUpperCase()} ${c.name || cid}: "cheaper at the shop" chip but cheapest listing $${lo} >= eBay mark $${s}`);
    if (vint && m >= 20 && lo > 0 && m > 1.5 * lo) { const k = s > 0 && m > 1.5 * s ? "hi" : "lo"; vhi[k].push(`${(c.name || cid)} $${m} vs listing $${lo}`); }
    if (s > 0 && x.sAsOf && c.rawAsOf && x.sAsOf < c.rawAsOf && Math.abs(s / c.raw - 1) > 0.25 && !vint && d != null && Math.abs(d) <= 0.6) add(5, G, cid, `${tk.toUpperCase()} ${c.name || cid}: spread chip computed vs an older mark ($${s} ${x.sAsOf} vs $${c.raw} ${c.rawAsOf})`);
  }
  // vintage market far above the cheapest listing: R38 amendment shows the price with no venue call (Mo's open question in
  // BLOCKED, "Vintage shop price — show it at all?") — one line per ticker, not one per card
  if (vhi.hi.length) add(5, A, `${tk}-vint-hi`, `${tk.toUpperCase()}: ${vhi.hi.length} vintage shop prices > 1.5x both the cheapest listing and our sold mark (e.g. ${vhi.hi.slice(0, 2).join("; ")})`);
  if (vhi.lo.length) add(5, G, `${tk}-vint-lo`, `${tk.toUpperCase()}: ${vhi.lo.length} vintage shop prices > 1.5x the cheapest listing, in line with our sold mark`);
  for (const [pid, ids] of pids) if (ids.length > 1) add(5, R, ids.join("+"), `${tk.toUpperCase()}: one TCGplayer product ${pid} matched to ${ids.length} cards (${ids.join(", ")})`);
}

// ---------------- 6 · raw vs TCGplayer / PriceCharting > 2x ----------------
for (const [tk, T] of Object.entries(TCG)) {
  if (VINT.has(tk)) continue;
  for (const [cid, x] of Object.entries(T.marks || {})) {
    const c = (BYID.get(cid) || {}).c; if (!c || c.raw == null || !(x.m > 0) || c.raw < 20) continue;
    // GREEN when TCGplayer's own cheapest listing backs its market (m <= 1.5x lo): the shop is dearer, not wrong (TU19 #170, Nov 11:
    // market $4,619.79, cheapest listing $3,799.99, eBay sold $2,254.59 — no chip prints at |d| > 60%)
    // ptHold (Nov 25 2026): a raw mark on a Price Truth hold prints no number anywhere; GREEN with its expiry, never hidden.
    const r = x.m / c.raw; if (r > 2 || r < 0.5) add(6, c.ptHold || (x.lo > 0 && x.m <= 1.5 * x.lo) ? G : A, cid, `${tk.toUpperCase()} ${c.name} #${c.num}: raw $${c.raw} vs TCGplayer $${x.m} (${r.toFixed(2)}x${x.lo ? ", cheapest listing $" + x.lo : ""})${c.ptHold ? ` — raw held (ptHold) until ${c.ptHold.until}` : ""}`);
  }
}
for (const [tk, C] of Object.entries(CARDS)) {
  for (const c of C.cards) {
    if (c.raw == null || c.raw < 20 || c.screened) continue;
    const pc = pcRaw(tk, String(c.key ?? c.num), c.rawAsOf); if (!pc) continue;
    // PC6_SKIP (Price Truth Nov 14 2026): a row a verifier already rejected keeps printing GREEN until its expiry date, so it
    // stops re-logging as AMBER every day but can never hide for good. Add only with the verifier's evidence.
    const sk = PC6_SKIP[c.id], skip = sk && (IDX.updated || "") <= sk.until;
    const r = c.raw / pc; if (r > 2 || r < 0.5) add(6, skip || c.ptHold ? G : A, c.id, `${tk.toUpperCase()} ${c.name} #${c.num}: raw $${c.raw} vs PriceCharting monthly $${pc} (${r.toFixed(2)}x)${skip ? ` — verifier-rejected until ${sk.until}: ${sk.why}` : c.ptHold ? ` — raw held (ptHold) until ${c.ptHold.until}` : ""}`, { page: C.page });
  }
}

// ---------------- 7 · placeholders (R35) ----------------
const HTML = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html") && f !== "card-dungeon.html");
const BAD = [[/\$\$\d/, R, "$$"], [/\$NaN|NaN%|\$undefined|\$null|>NaN</, R, "NaN/undefined price"], [/\$-\d/, A, "negative price"]];
for (const f of HTML) {
  const t = fs.readFileSync(path.join(ROOT, f), "utf8").replace(/<script[\s\S]*?<\/script>/g, "");
  for (const [re, sev, lab] of BAD) { const m = t.match(re); if (m) add(7, sev, f, `${f}: ${lab} → "${t.slice(Math.max(0, m.index - 40), m.index + 30).replace(/\s+/g, " ")}"`); }
}

// ---------------- 8 · deals / auctions > 40% under the mark ----------------
if (has("data/feed/deals-latest.json")) {
  const D = rd("data/feed/deals-latest.json");
  for (const r of D.rows || []) {
    const id = `${r.cardId}:${r.grade}`;
    // the yardstick must still be a printed figure: a graded mark the ladder now holds, or a raw mark that moved, voids the row
    let cur = null;
    if (r.kind === "pokemon") {
      const hit = BYID.get(r.cardId);
      if (hit) {
        if (r.grade === "raw") cur = hit.c.raw;
        else { const g = G_[hit.tk] && G_[hit.tk].cards && G_[hit.tk].cards[String(hit.c.key ?? hit.c.num)]; const x = g && g[r.grade]; cur = x ? (x.held ? 0 : x.m) : null; }
      }
    }
    if (cur === 0) add(8, R, id, `/deals ${r.tk} ${r.card} #${r.num} ${r.grade}: yardstick $${r.mark} is now HELD by the ladder guard`);
    // Dec 1 2026: a "% under our mark" row whose listing is at or above TODAY's mark is a false deal label (TH26 Gengar #94 PSA 10
    // "$315 · 32% under $460" vs a $310 Nov 30 mark, frozen feed). api/_lib/deal-yardstick.js drops these at serve time.
    else if (cur != null && r.total != null && r.total >= cur) add(8, R, id, `/deals ${r.tk} ${r.card} #${r.num} ${r.grade}: listing $${r.total} labelled under $${r.mark}, but today's mark is $${cur}`);
    else if (cur != null && r.mark && Math.abs(cur / r.mark - 1) > 0.25) add(8, A, id, `/deals ${r.tk} ${r.card} #${r.num} ${r.grade}: row mark $${r.mark} vs current $${cur}`);
    // deep rows need a fresh, uncontradicted yardstick (deals.mjs DEEP_MAX_MARK_AGE_DAYS / DEEP_LAST_SALE_GAP, Nov 7 2026);
    // age is read against the feed's own day, so the sweep stays deterministic
    if (r.mark && r.total != null && r.total / r.mark - 1 < -0.4 && r.grade !== "raw" && r.kind === "pokemon") {
      const day = Date.parse(D.day || String(D.generated || "").slice(0, 10)), asOf = Date.parse(r.markAsOf || "");
      const maxAge = (D.rules && D.rules.slabDeepMaxMarkAgeDays) || 10;
      if (Number.isFinite(day) && Number.isFinite(asOf) && (day - asOf) / 864e5 > maxAge) add(8, R, id, `/deals ${r.tk} ${r.card} #${r.num} ${r.grade}: ${(r.disc * 100).toFixed(0)}% vs a yardstick ${Math.round((day - asOf) / 864e5)} days old (${r.markAsOf})`);
    }
    // stale yardstick (deals.mjs STALE_SLAB_UNDER / STALE_SET_DROP, Nov 9 2026): TH26 Charizard #4 PSA 10 "$1,220 · 40% under" a
    // 14-day-old median while PSA 10 sales ran $820-$1,180 — more than 25% under a stale mark, or any row on a set whose index fell
    // more than 10% since the mark date, is a wrong-money label
    if (r.mark && r.total != null && r.grade !== "raw" && r.kind === "pokemon") {
      const day = Date.parse(D.day || String(D.generated || "").slice(0, 10)), asOf = Date.parse(r.markAsOf || "");
      const maxAge = (D.rules && D.rules.slabDeepMaxMarkAgeDays) || 10, su = (D.rules && D.rules.slabStaleUnder) || 0.25, sd = (D.rules && D.rules.slabStaleSetDrop) || 0.10;
      if (Number.isFinite(day) && Number.isFinite(asOf) && (day - asOf) / 864e5 > maxAge) {
        const age = Math.round((day - asOf) / 864e5), allDays = (D.rules && D.rules.slabStaleAllDays) || 14;
        // (c) Nov 11 2026: any slab row on a yardstick older than 14 days (verifier: 6 of 9 such rows sat at or above the market)
        if (age > allDays) add(8, R, id, `/deals ${r.tk} ${r.card} #${r.num} ${r.grade}: ${(r.disc * 100).toFixed(0)}% under a yardstick ${age} days old (${r.markAsOf}); nothing under 14 days backs it`);
        else if (r.total / r.mark - 1 < -su) add(8, R, id, `/deals ${r.tk} ${r.card} #${r.num} ${r.grade}: ${(r.disc * 100).toFixed(0)}% under a yardstick ${age} days old (${r.markAsOf})`);
        else {
          const h = IDX[r.tk] && IDX[r.tk].history;
          if (Array.isArray(h) && h.length) {
            const b = h.filter((e) => e && e.date <= r.markAsOf && e.level > 0), last = h[h.length - 1];
            if (b.length && last.level > 0 && last.level / b[b.length - 1].level - 1 < -sd) add(8, R, id, `/deals ${r.tk} ${r.card} #${r.num} ${r.grade}: ${(r.disc * 100).toFixed(0)}% vs a ${age}-day-old yardstick while ${r.tk} fell ${((1 - last.level / b[b.length - 1].level) * 100).toFixed(1)}% since`);
          }
        }
      }
    }
    if (r.disc != null && r.disc <= -0.4) add(8, A, id, `/deals ${r.tk} ${r.card} #${r.num} ${r.grade}: $${r.total} = ${(r.disc * 100).toFixed(0)}% vs mark $${r.mark} (${r.markBasis || ""})`);
  }
}
if (has("data/feed/auctions-latest.json")) {
  const AU = rd("data/feed/auctions-latest.json");
  const deep = (AU.rows || []).filter((r) => r.mark && r.total != null && r.total / r.mark - 1 <= -0.4);
  if (deep.length) add(8, A, "auctions", `/auctions: ${deep.length} of ${(AU.rows || []).filter((r) => r.mark).length} marked rows show > 40% under our price (early bids, not prices)`);
}

// 1c · printed "Biggest move" on a mark of fewer than 3 sales (Price Truth Nov 20 2026): ND1E Shining Kabutops #108 printed
// "▼ 53%" on two September sales after the 1st Edition title check thinned its rows. js/plain-read.js (thinN) and
// lib/home-v2.mjs now skip such rows; RED if a baked page still names one, or names a ptHold row.
for (const [tk, v] of Object.entries(IDX)) {
  if (!v || typeof v !== "object" || !Array.isArray(v.basket) || !v.page || v.status === "retired") continue;
  const f = v.page.replace(/^\//, "") + ".html"; if (!HTML.includes(f)) continue;
  const t = fs.readFileSync(path.join(ROOT, f), "utf8").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  // Dec 14 2026: also "Biggest move this week" (the regex read only "since <date>"), and a row released by the move guard at
  // this mark (released.at === asOf; IW 2026-12-14 F2, BOW26/BB26 Pierce ▲ 116% on a flat week) is RED like a ptHold row.
  const m = /Biggest move (?:this week|since [A-Z][a-z]{2} \d{1,2}):? (.+?) #([\w-]+) [▲▼]/.exec(t); if (!m) continue;
  const b = v.basket.find((x) => String(x.num) === m[2] && x.name === m[1].trim()); if (!b) continue;
  const nn = b.wn != null ? b.wn : b.n30;
  const rel = !!(b.released && String(b.asOf).slice(0, 10) === b.released.at);
  if (b.ptHold || rel || (typeof nn === "number" && nn < 3)) add(1, R, `${tk}#${b.num}`, `${tk} prints "Biggest move" on ${b.name} #${b.num} (${b.ptHold ? "ptHold" : rel ? "released hold, read " + b.released.since : "n" + nn})`, { page: v.page });
}

// ---------------- 9 · static card shells behind the data (Price Truth Nov 14 2026) ----------------
// tools/build-card-template.mjs bakes each static /card-<slug> page's meta description and first-paint line ("Raw $958 ·
// read Nov 2") from data/cards/<tk>.json, but no price lane re-bakes after a mark (UMB-META: Umbreon #161 told Google $958 on
// Nov 9-14 while the page rendered $1,075). The shell is dated, so a one-mark lag is AMBER; RED when the baked figure is
// more than 2x off the current mark or names a different date than a mark 3+ weeks newer. Fix: build-card-template --keep-robots.
let shellLag = 0, shellN = 0, shellWorst = [];
for (const f of HTML.filter((f) => f.startsWith("card-"))) {
  const t = fs.readFileSync(path.join(ROOT, f), "utf8");
  const id = (/<main class="cdp" id="cdp" aria-live="polite" data-card-id="([^"]+)"/.exec(t) || [])[1]; if (!id) continue;
  const m = /<meta name="description" content="[^"]*?: raw \$([\d,.]+) \([^,)]*, ([A-Z][a-z]{2} \d{1,2}, \d{4})\)/.exec(t); if (!m) continue;
  const b = BYID.get(id); if (!b || b.c.raw == null) continue;
  shellN++;
  const baked = +m[1].replace(/,/g, ""), cur = b.c.raw, bakedDay = Date.parse(m[2] + " UTC"), curDay = Date.parse((b.c.rawAsOf || "") + "T00:00:00Z");
  const near = Math.abs(baked - cur) <= Math.max(0.01, cur * 0.005) || (cur >= 100 && Math.round(cur) === baked);
  if (near) continue;
  shellLag++;
  const r = baked / cur, age = Number.isFinite(bakedDay) && Number.isFinite(curDay) ? Math.round((curDay - bakedDay) / 864e5) : 0;
  shellWorst.push({ f, id, baked, cur, r, age, asOf: b.c.rawAsOf, bakedOn: m[2] });
}
shellWorst.sort((a, b) => Math.abs(Math.log(b.r)) - Math.abs(Math.log(a.r)));
for (const w of shellWorst) if (w.r > 2 || w.r < 0.5 || w.age >= 21) add(9, R, w.id, `/${w.f.replace(/\.html$/, "")}: shell says raw $${w.baked} (${w.bakedOn}) vs current mark $${w.cur} (${w.asOf}), ${w.r.toFixed(2)}x`);
if (shellLag && !findings.some((x) => x.check === 9 && x.sev === R)) add(9, A, "shells", `${shellLag} of ${shellN} static card pages bake a raw figure one mark behind data/cards (worst /${shellWorst[0].f.replace(/\.html$/, "")}: $${shellWorst[0].baked} ${shellWorst[0].bakedOn} vs $${shellWorst[0].cur} ${shellWorst[0].asOf}) — re-bake: node tools/build-card-template.mjs --keep-robots`);

// ---------------- 10 · printed concentration vs the live basket (Price Truth Nov 15 2026, KB P75) ----------------
// An EX sub-line printed "<card> is N% of the index" from its launch day (Oct 12 uncap) beside the method text's live
// "the top card is M%". build-sector-index now computes the clause at bake; this check holds it there. AMBER at > 0.2 pt.
for (const [tk, v] of Object.entries(IDX)) {
  if (!v || !v.sub || !v.sub.EX || !Array.isArray(v.basket) || !v.page) continue;
  const f = v.page.replace(/^\//, "") + ".html"; if (!HTML.includes(f)) continue;
  const t = fs.readFileSync(path.join(ROOT, f), "utf8");
  const m = / is ([\d.]+)% of the index; this line is what the rest of the set did/.exec(t); if (!m) continue;
  const val = (b) => (typeof b.price === "number" ? b.price * (b.w == null ? 1 : b.w) : 0);
  const bv = v.basket.reduce((s, b) => s + val(b), 0), ex = v.basket.filter((b) => v.sub.EX.nums.includes(String(b.num))).reduce((s, b) => s + val(b), 0);
  if (!(bv > 0)) continue;
  const live = (ex / bv) * 100, shown = +m[1];
  if (Math.abs(live - shown) > 0.2) add(10, A, tk + "-ex", `${tk}: EX line prints ${shown}% of the index vs ${live.toFixed(1)}% on the live basket`, { page: v.page });
}

// ---------------- 11 · [3b] graded cells a fresh read released, and PSA 9 far above PriceCharting Grade 9 ----------------
// Price Truth run 41 (Dec 17 2026), ruled YES by the CoS desk (desk rows Dec 17, LEDGER O-218 close): the Dec 17 TRK read lifted
// three verifier / c-last holds (Blaine's Charizard PSA 9 $3,575, Gengar LV.X PSA 9 $9,500, Leafeon LV.X PSA 9 $7,441.79) and
// they printed until the next Price Truth run, because [3] sees only inversions and n<3.
//   (i)  a cell held in the g-file's previous READ (the newest earlier version in git whose `day` differs) and printed now.
//        RED when that hold was a human / verifier hold (v-*, cb-*) or c-last: someone showed the figure wrong; AMBER otherwise.
//   (ii) a printed PSA 9 median above 2.5x PriceCharting's Grade 9 (h-<tk>.json, fresh within 62 days). Grade 9 mixes graders,
//        so a PSA 9 above it is normal; 2.5x is not. RED when the newest PSA 9 sale is also under 0.6x the median (the median
//        sits over a spike the market has left: Gengar LV.X $9,500 vs Grade 9 $3,688, last sale $3,550); AMBER otherwise.
// Reads git history only (no network); without a git checkout (i) is skipped and says so.
// Rows the verifier REJECTED (the printed figure is backed by dated PSA sales of the right card), each for the read it judged
// (`read` = the cell's asOf); a fresh read is checked again. Verifier Dec 17 + Dec 21 2026 (Price Truth runs 41, 42).
const B3_REVIEWED = {
  "trk-col-sl10-psa9": { read: "2026-12-17", why: "verifier Dec 17: PSA 9 sold $36k-$75k Oct 5-Nov 18, median ~$56k; falling, watch" },
  "bssl-95-psa9": { read: "2026-12-13", why: "verifier Dec 21: the 3 PSA 9 sales in 90 d are $133.27 / $60 / $19.99; PC Grade 9 mixes graders" },
  "sv151-136-psa9": { read: "2026-12-13", why: "verifier Dec 21: PSA 9 $100 (11-20), $115 (11-25), $39 (11-27), regular card; earlier PSA 9 $9-18, watch" },
  "gstar-doublecrisis-15-psa9": { read: "2026-12-17", why: "verifier Dec 21: English PSA 9 $8,100 / $7,600 / $4,650 / $3,700 Oct 1-Nov 25; the ~$1k rows are the Portuguese print" },
  "tr00-11-psa9": { read: "2026-12-13", why: "verifier Dec 21: PSA 9 $223.50 / $232.50 / $380 / $389.99 Sep 21-Oct 15, median $306.25" },
  "trk-wp24-psa10": { read: "2026-12-17", why: "verifier Dec 21: original PSA 10 sold $28,954 / $30,200 / $30,000 Sep 30-Nov 27 (basket carries one $215 Celebrations slab)" },
  "trk-twm214-psa9": { read: "2026-12-17", why: "verifier Dec 21: PSA 9 sold $177-$259 Dec 12-20; PSA 9 near raw is normal for this SIR" },
};
const b3ok = (id, lab, asOf) => { const r = B3_REVIEWED[`${id}-${lab}`]; return !!(r && r.read === String(asOf || "").slice(0, 10)); };
let b3Prior = 0, b3NoGit = false, b3Reviewed = 0;
{
  const { execFileSync } = await import("node:child_process");
  const { pcOf } = await import(path.join(ROOT, "tools/lib/ladder-guard.mjs"));
  const git = (...a) => execFileSync("git", ["-C", ROOT, ...a], { encoding: "utf8", maxBuffer: 64 << 20, stdio: ["ignore", "pipe", "ignore"] });
  const strong = (why) => /^(v-|cb-)/.test(String(why || "")) || why === "c-last";
  for (const [tk, Gf] of Object.entries(G_)) {
    const C = CARDS[tk]; if (!C || !Gf.cards) continue;
    const cm = new Map(C.cards.map((x) => [String(x.key ?? x.num), x]));
    // (i) previous read
    let prev = null;
    if (!b3NoGit) {
      try {
        const shas = git("log", "--format=%H", "-n", "12", "--", `data/cards/g-${tk}.json`).split("\n").filter(Boolean);
        for (const s of shas) { const P = JSON.parse(git("show", `${s}:data/cards/g-${tk}.json`)); if (P.day && P.day !== Gf.day) { prev = P; break; } }
      } catch (e) { if (!fs.existsSync(path.join(ROOT, ".git"))) b3NoGit = true; }
    }
    if (prev && prev.cards) b3Prior++;
    for (const [k, g] of Object.entries(Gf.cards)) {
      const c = cm.get(String(k)); if (!c) continue;
      const id = c.id || `${tk}-${k}`, nm = `${tk.toUpperCase()} ${c.name || k} #${c.num || k}`;
      const pg = prev && prev.cards && prev.cards[k];
      for (const lab of ["psa9", "psa10", "tag10"]) {
        const now = g[lab], was = pg && pg[lab];
        if (!now || now.held || !was || !was.held) continue;
        const shown = figOf(now); if (shown == null || (now.n || 0) < 3) continue;   // prints only at n >= 3
        if (b3ok(id, lab, g.asOf || Gf.day)) { b3Reviewed++; continue; }
        add(11, strong(was.held.why) ? R : A, `${id}-${lab}-rel`, `${nm} ${lab.replace("psa", "PSA ").replace("tag", "TAG ")} $${shown} (n${now.n}/${now.basis}) printed; held "${was.held.why}" at the ${prev.day} read`, { page: C.page });
      }
      // (ii) PSA 9 vs PriceCharting Grade 9
      const p9 = g.psa9, v9 = figOf(p9);
      if (v9 != null && (p9.n || 0) >= 3) {
        const hr = H[tk] && ((H[tk].cards && H[tk].cards[k]) || H[tk][k]);
        const pc = pcOf(hr, g.asOf || Gf.day);
        if (pc && pc.g9 > 0 && v9 > 2.5 * pc.g9 && b3ok(id, "psa9", g.asOf || Gf.day)) b3Reviewed++;
        else if (pc && pc.g9 > 0 && v9 > 2.5 * pc.g9) {
          const lp = p9.last && p9.last.p, falling = Number.isFinite(lp) && lp < 0.6 * v9;
          add(11, falling ? R : A, `${id}-psa9-g9`, `${nm} PSA 9 $${v9} (n${p9.n}/${p9.basis}) = ${(v9 / pc.g9).toFixed(1)}x PC Grade 9 $${pc.g9}${Number.isFinite(lp) ? `; last sale $${lp} ${p9.last.d}` : ""}`, { page: C.page });
        }
      }
    }
  }
}

// ---------------- report ----------------
const NAMES = { 1: "one-card moves", 2: "1st Ed vs Unlimited", 3: "graded inversions / n<3", 4: "thin marks as recent sales", 5: "shop-price residuals", 6: "raw vs TCG/PC >2x", 7: "placeholders", 9: "static card shells", 8: "deals/auctions >40% under", 10: "printed weight vs live basket", 11: "[3b] graded released since prior read / PSA 9 > 2.5x PC Grade 9" };
const cnt = (sev, ch) => findings.filter((f) => f.sev === sev && (ch == null || f.check === ch)).length;
const red = cnt(R), amber = cnt(A), green = cnt(G);
if (!QUIET) {
  console.log(`PRICE TRUTH sweep · ${ROOT} · indices.updated ${IDX.updated || "?"}`);
  console.log(`scope: ${Object.keys(CARDS).length} card files · ${gradedCells} graded cells (${n2Stored} stored on n<3) · ${tcgMarks} TCG marks · ${pairsCompared} edition pairs · ${HTML.length} html`);
  for (let ch = 1; ch <= 11; ch++) {
    const fs_ = findings.filter((f) => f.check === ch);
    console.log(`\n[${ch}] ${NAMES[ch]}: RED ${cnt(R, ch)} · AMBER ${cnt(A, ch)} · GREEN ${cnt(G, ch)}`);
    for (const sev of [R, A]) for (const f of fs_.filter((f) => f.sev === sev).slice(0, TOP)) console.log(`  ${sev === R ? "🔴" : "🟡"} ${f.msg}${f.page ? "  " + f.page : ""}`);
  }
  console.log(`\n[3b] prior reads compared: ${b3Prior} g-files${b3NoGit ? " (no git: (i) skipped)" : ""} · verifier-reviewed rows skipped: ${b3Reviewed}`);
  console.log(`\nLIVE WRONG-MONEY SIGNALS (RED): ${red} · AMBER ${amber} · GREEN ${green}`);
}
if (OUT) fs.writeFileSync(OUT, JSON.stringify({ root: ROOT, updated: IDX.updated, red, amber, green, findings }, null, 1));
process.exit(red ? 1 : 0);
