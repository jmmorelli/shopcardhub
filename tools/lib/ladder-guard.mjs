// ladder-guard.mjs — plausibility guards on the graded ladder (PSA 9 / PSA 10 / TAG 10) before any cell is published
// (price-truth backlog, CoS, Nov 3 2026). The Nov 3 sweep found four graded marks a visitor would act on that were wrong:
// TU19 #113 PSA 10 $9,100 = 57x its own PSA 9 (two fake "40% below" deals), NR01 #66 PSA 10 $130.50 below raw and PSA 9
// (2021 Classic Collection reprints in the median), BS99 #4 PSA 10 $10,300 at 0.39x PriceCharting with a $31,000 last sale
// (fed /should-i-grade and /best-charizard-cards), SK03 #150 PSA 10 $36,000 above its own $22,100 last sale.
//
// A held cell keeps its counts (n, n365) and moves its figures to `held` ({ m, m365, last, why }), so nothing that reads
// .m / .m365 / .last (card page, desks, should-i-grade, deals, checklists) can print or derive from it. Pages print the
// empty wording they already use ("No verified sale"). The next fresh read of the card replaces the row and re-runs the
// guards; an offline re-run (build-card-ladder.mjs --guard) never un-holds a held cell.
//
// The rules (R18 + the Nov 3 backlog). Each cell's figure v = m (the 30d/90d median) else m365 (the 12-month median);
// a cell with only a lone `last` sale is checked by (a) only, on that sale.
//   a-raw   v below the card's raw sold mark
//   a-psa9  PSA 10 below the same card's PSA 9 (its median, else its lone last sale)
//   a-tag-psa9  TAG 10 below the same card's PSA 9, same basis (Nov 4)
//   a-15x   PSA 10 more than 15x the same card's PSA 9 median when that median has >= 3 sales (another card's sales leaking in).
//           Exempt when PriceCharting's own PSA 10 estimate for BOTH of its last two months sits within 0.5-2x of our median:
//           WOTC PSA 10s routinely run 15-40x a PSA 9 (set medians 4.5-14x), and the literal rule held 72 cells, ~70 of them
//           matching PriceCharting. A leak shows as a level PriceCharting did not have the month before (TU19 #113: $850 -> $6,537).
//           A PriceCharting PSA 10 that is the identical figure in both months is a carried estimate, not two reads, and does not
//           exempt (Price Truth, Nov 11 2026: CEL21 Light Toxtricity SWSH137 PSA 10 $2,499 on 3 sales = 57x PSA 9, PriceCharting
//           $2,499 Sep and Oct on ~4 sales a year; Scrydex PSA 10 sales Jul-Oct ran $204-$1,025, last $500 Oct 13).
//   b-pc    a PSA 10 median under 0.4x or over 2.5x PriceCharting's own PSA 10 estimate for the card (h-<tk>.json, its latest
//           month within 62 days of the read). PriceCharting's Grade 9 column mixes graders, so PSA 9 has no external check.
//   c-last  a median when the most recent title-verified sale of that grade is over 3x or under 0.33x it. Exempt: a median
//           PriceCharting's latest estimate corroborates (0.67-1.5x; PSA 10 vs its PSA 10, PSA 9 vs its Grade 9 — used only to
//           exempt, never to hold, because Grade 9 mixes graders) — then the lone last sale is the outlier, not the median
//           (AH26 #226: 29-sale median $187.50, PriceCharting $190, last sale $51; BS1E #4 PSA 9 $44,056 vs Grade 9 $33,573,
//           last "PSA 9" $6,850).
//   c-last (90d variant; Price Truth Dec 28 2026, CoS desk yes Dec 17 after one dry run) a 90-day median whose most recent
//           title-verified sale is under 0.4x it AND falls inside the last 30 days of the read: the median is an old spike the
//           market has left (TRK Arceus Gengar LV.X PSA 9 $9,500 on an October spike, last sale $3,550 Dec 11 = 0.37x, just inside
//           c-last's 0.33). Same PriceCharting exemption as c-last. Hold only; no figure changes.
export const GUARD = { v: 1, x15: 15, x15MinN: 3, x15PcBand: [0.5, 2], pcLo: 0.4, pcHi: 2.5, pcMaxAgeDays: 62, lastHi: 3, lastLo: 0.33, lastPcBand: [0.67, 1.5], last90Lo: 0.4, last90Days: 30 };
const GR = ["psa9", "psa10", "tag10"];
const fig = (x) => (x ? (x.m != null ? x.m : x.m365 != null ? x.m365 : null) : null);

// PriceCharting's estimates for the card (h-<tk>.json rows [month, ungraded, Grade 9 any grader, PSA 10]), each from its latest
// month within pcMaxAgeDays of the read: { v: PSA 10, prev: PSA 10 the month before, g9: Grade 9 } (null where missing)
export function pcOf(hist, asOf) {
  if (!Array.isArray(hist)) return null;
  const fresh = (r) => !asOf || (Date.parse(asOf) - Date.parse(r[0] + "-15")) / 864e5 <= GUARD.pcMaxAgeDays;
  const r10 = hist.filter((r) => Array.isArray(r) && r[3] > 0), r9 = hist.filter((r) => Array.isArray(r) && r[2] > 0);
  const a = r10[r10.length - 1], b = r9[r9.length - 1];
  const v = a && fresh(a) ? a[3] : null;
  return { v, prev: v != null && r10.length > 1 ? r10[r10.length - 2][3] : null, g9: b && fresh(b) ? b[2] : null };
}
const inBand = (x, [lo, hi]) => Number.isFinite(x) && x >= lo && x <= hi;

// returns { psa9?: why, psa10?: why, tag10?: why } — the cells to hold and the first rule each one failed
export function guardCard(c, raw, pc) {
  const out = {};
  if (!c || typeof c !== "object") return out;
  const rawOk = Number.isFinite(raw) && raw > 0;
  const lone = (x) => (x && x.m == null && x.m365 == null && x.last && Number.isFinite(x.last.p) ? x.last.p : null);
  // (a) raw floor, every grade — on the median figure, else the lone sale
  for (const k of GR) {
    const x = c[k]; if (!x || x.held) continue;
    const v = fig(x) != null ? fig(x) : lone(x);
    if (v != null && rawOk && v < raw) out[k] = "a-raw";
  }
  const p9 = c.psa9 && !out.psa9 && !c.psa9.held ? c.psa9 : null;
  const p9v = p9 ? (fig(p9) != null ? fig(p9) : lone(p9)) : null;
  const x10 = c.psa10;
  if (x10 && !x10.held && !out.psa10) {
    const v = fig(x10) != null ? fig(x10) : lone(x10);
    if (v != null && p9v != null && v < p9v) out.psa10 = "a-psa9";
    else if (fig(x10) != null && p9 && p9.m != null && p9.n >= GUARD.x15MinN && fig(x10) > GUARD.x15 * p9.m &&
      !(pc && pc.v && pc.prev && pc.v !== pc.prev && inBand(fig(x10) / pc.v, GUARD.x15PcBand) && inBand(fig(x10) / pc.prev, GUARD.x15PcBand))) out.psa10 = "a-15x";
    else if (fig(x10) != null && pc && pc.v && (fig(x10) < GUARD.pcLo * pc.v || fig(x10) > GUARD.pcHi * pc.v)) out.psa10 = "b-pc";
  }
  // (a-tag) TAG 10 below the same card's PSA 9 (its median, else its lone last sale) — Price Truth sweep Nov 3, 20 cells;
  // held, never restated (Night Crew Nov 4, interim for Price Truth under the CoS Nov 3 ruling)
  const t10 = c.tag10;
  if (t10 && !t10.held && !out.tag10) {
    const v = fig(t10) != null ? fig(t10) : lone(t10);
    if (v != null && p9v != null && v < p9v) out.tag10 = "a-tag-psa9";
  }
  // (c) last-sale sanity, every grade with a median
  for (const k of GR) {
    const x = c[k]; if (!x || x.held || out[k]) continue;
    const v = fig(x); if (v == null || !x.last || !Number.isFinite(x.last.p)) continue;
    const ref = !pc ? null : k === "psa10" ? pc.v : k === "psa9" ? pc.g9 : null;
    if (ref && inBand(v / ref, GUARD.lastPcBand)) continue;
    if (x.last.p > GUARD.lastHi * v || x.last.p < GUARD.lastLo * v) { out[k] = "c-last"; continue; }
    // (c', 90d variant) a recent sale under 0.4x a 90-day median
    const asOf = c.asOf, ld = x.last.d;
    if (x.basis === "90d" && x.m != null && asOf && ld && (Date.parse(asOf) - Date.parse(ld)) / 864e5 <= GUARD.last90Days &&
      x.last.p < GUARD.last90Lo * x.m) out[k] = "c-last";
  }
  return out;
}

// moves a cell's figures to `held`; returns the new cell
export function holdCell(x, why) {
  const held = { why, ...(x.m != null ? { m: x.m } : {}), ...(x.m365 != null ? { m365: x.m365 } : {}), ...(x.last ? { last: x.last } : {}) };
  const { m365, ...rest } = x;
  return { ...rest, m: null, basis: null, last: null, held };
}

// (d) stale yardstick in a falling set — temporary display hold (CoS, BLOCKED row "Graded ladder 14 days old", Price Truth
// proposal 3 ruled ADOPT Nov 9 2026). The ladder read was missed Nov 2 and Nov 9, so card pages printed Oct 26 medians in sets
// that have fallen since: TH26 Charizard #4 PSA 10 $2,017.43 while PSA 10 sales Nov 2-10 ran a $927 median (PriceCharting
// $955.99; Price Truth verifier Nov 9 + Nov 10). A cell whose card read (asOf, else the file's day) is more than
// STALE.maxAgeDays old is held when the card's own set index fell more than STALE.setDrop from its last level on or before
// that read to its newest level. Hold only: no mark, level or basket changes. It lifts by itself at the next ladder read
// (a fresh read is never stale and replaces the row). Applied by `build-card-ladder.mjs --guard`.
export const STALE = { maxAgeDays: 10, setDrop: 0.10, why: "d-stale-set" };
export function setDropSince(history, since) {
  if (!Array.isArray(history) || !history.length || !since) return null;
  const before = history.filter((e) => e && e.date <= since && e.level > 0), last = history[history.length - 1];
  if (!before.length || !(last && last.level > 0)) return null;
  return last.level / before[before.length - 1].level - 1;
}
// holds every live cell of one ticker's cards that fails (d), in place; today = "YYYY-MM-DD". Returns [{ key, grade, why, m, last, drop }].
export function staleHoldTicker(cards, history, today, fileDay) {
  const held = [];
  for (const [key, c] of Object.entries(cards || {})) {
    if (!c || typeof c !== "object") continue;
    const asOf = c.asOf || fileDay;
    if (!asOf || (Date.parse(today) - Date.parse(asOf)) / 864e5 <= STALE.maxAgeDays) continue;
    const drop = setDropSince(history, asOf);
    if (drop == null || drop >= -STALE.setDrop) continue;
    for (const k of GR) {
      const x = c[k]; if (!x || x.held || (x.m == null && x.m365 == null && !x.last)) continue;
      held.push({ key, grade: k, why: STALE.why, m: x.m, m365: x.m365, last: x.last, drop });
      c[k] = holdCell(x, STALE.why);
    }
  }
  return held;
}

// (d') any graded read more than 21 days old — temporary display hold (CoS ruling Nov 11 2026 on Price Truth run 9 "For the
// CoS" 1, BLOCKED row "Graded ladder 16 days old"; built by Price Truth Nov 12). The Monday ladder read missed Nov 2 and Nov 9,
// so every graded cell is on the Oct 26-27 read; the verifier found CZ23 Mew GG10 PSA 10 printed at $1,087.50 against
// ~$700 of sales (Nov 6). From STALE_AGE.from (Tue Nov 17 2026) a cell whose card read (asOf, else the file's day) is more than
// STALE_AGE.maxAgeDays old is held "Being re-read", in any set. Hold only: no mark, level or basket changes. It lifts by itself
// at the next ladder read (a fresh read replaces the row). Before `from` it holds nothing. Mirrored client-side (same dates)
// in js/card-page.js, js/should-i-grade.js and js/checklist-sheet.js so it engages on Nov 17 without a rebuild.
export const STALE_AGE = { maxAgeDays: 21, from: "2026-11-17", why: "d-stale-age" };
export function staleAgeHoldTicker(cards, today, fileDay) {
  const held = [];
  if (!today || today < STALE_AGE.from) return held;
  for (const [key, c] of Object.entries(cards || {})) {
    if (!c || typeof c !== "object") continue;
    const asOf = c.asOf || fileDay;
    if (!asOf || (Date.parse(today) - Date.parse(asOf)) / 864e5 <= STALE_AGE.maxAgeDays) continue;
    for (const k of GR) {
      const x = c[k]; if (!x || x.held || (x.m == null && x.m365 == null && !x.last)) continue;
      held.push({ key, grade: k, why: STALE_AGE.why, m: x.m, m365: x.m365, last: x.last, age: Math.round((Date.parse(today) - Date.parse(asOf)) / 864e5) });
      c[k] = holdCell(x, STALE_AGE.why);
    }
  }
  return held;
}

// (v) verifier holds — one cell the Price Truth verifier (charter step 2b: a fresh agent re-pulls PriceCharting / eBay sold and
// confirms the printed figure is wrong) found off the market, held until the card's next ladder read. Each entry names the read
// it holds (`read`): a cell whose asOf is newer is a fresh read and is never held. Hold only, no figure changes.
//   CZ23 Mew GG10 PSA 10 $1,087.50 (30 sales, read Oct 26 2026): PriceCharting $679.74 Nov 12, eBay PSA 10 sold $695-$720
//   Nov 6 (verifier Nov 11 + Nov 12; PriceCharting's own Oct figure was $1,099.99, so no data rule here can see the drop).
export const VERIFIER_HOLDS = [
  { tk: "cz23", key: "GG10", grade: "psa10", read: "2026-10-26", why: "v-verifier", note: "Price Truth Nov 12 2026: PC $679.74, sold $695-720 Nov 6" },
  // NG00 (Neo Genesis unlimited) Typhlosion #17 PSA 9 $4,042.07 on 3 sales (read Nov 30 2026): PriceCharting unlimited PSA 9
  // $1,967.55 (1st Edition PSA 9 $5,611.59), last sale $2,125 Nov 25 — the median most likely carries 1st Edition slabs
  // (verifier Dec 1 2026). It also yardsticked a /deals row "$4,500 · 10% under $5,000".
  // Extended to the Dec 28 read (Price Truth Dec 5 2026, verifier Dec 4): of 14 PSA 9 rows in 365 days only three are titled
  // Unlimited (two Swirl copies $3,904.50 / $4,042.07, one $1,000); the $5,000-$7,500 rows name no edition and sit with the
  // 1st Ed PSA 9 sales ($6,600-$10,100); plain rows run $870-$2,125; PC Grade 9 $1,492.64 Dec 4. A Dec 7 90-day read would print
  // ~$5,050 (~$3,560 even without Swirl), so no title filter fixes it — the general fix is the b-pc9 band (Mo's calls (l)).
  { tk: "ng00", key: "17", grade: "psa9", read: "2026-12-28", why: "v-verifier", note: "Price Truth Dec 5 2026: PC unl PSA 9 $1,492.64 Dec 4; titled-Unlimited PSA 9 sales $1,000-$4,042 (Swirl); untitled $5-7.5k rows are 1st Ed" },
  // TRK (tracked, no index) Majestic Dawn Leafeon LV.X #99 PSA 9 $6,999.99 on 3 sales in 90 days (read Dec 4 2026, last $7,883.58
  // Nov 1). Re-logged unchanged Dec 4-8 (🔴 by the 3-day rule); verifier Dec 9: needs_validation — PokeInvest PSA 9 median $2,800
  // (3 sales), PriceCharting Grade 9 (any grader) $5,994.47; the Nov 1 sale could not be read. Held until the next TRK read.
  { tk: "trk", key: "md99", grade: "psa9", read: "2026-12-04", why: "v-verifier", note: "Price Truth Dec 9 2026: verifier needs_validation; PokeInvest PSA 9 median $2,800 vs our $6,999.99 (n3)" },
  // Extended to the Dec 10 TRK read (Price Truth Dec 11 2026): the new read prints $7,441.79 on 2 PSA 9 sales in 90 days (last
  // $7,883.58 Nov 1) — the same unconfirmed rows. Verifier Dec 11: needs_validation again (PriceCharting Grade 9, any grader,
  // $5,949; PokeInvest $2,800 on 3; no dated PSA 9 row readable). Held to the next TRK read after Dec 10.
  { tk: "trk", key: "md99", grade: "psa9", read: "2026-12-10", why: "v-verifier", note: "Price Truth Dec 11 2026: verifier needs_validation; PC Grade 9 $5,949, PokeInvest $2,800 vs our $7,441.79 (n2/90d)" },
  // Price Truth Dec 17 2026 (verifier Dec 17). The Dec 17 TRK read (Coverage Builder, 5a4ce25) released three cells:
  //  - md99 Leafeon LV.X PSA 9 $7,441.79 again on the same 2 sales (last Nov 1): re-logged since Dec 4 (🔴 by the 3-day rule);
  //    verifier needs_validation (PC Grade 9 any grader $5,889, PokeInvest PSA 9 $2,800 on 3, no dated PSA 9 sale found).
  //  - gyc2 Gym Challenge Blaine's Charizard (Unlimited) PSA 9 $3,575 (n4/30d): confirmed — Unlimited PSA 9 sales Nov 18-Dec 9
  //    $1,300-$1,400 (PriceCharting); 1st Edition PSA 9 sold $2,650 Dec 14, so the median sits above the 1st Ed market. Root cause
  //    (1st Edition slabs passing the graded title check) is open.
  //  - arc97 Arceus Gengar LV.X PSA 9 $9,500 (n15/90d): confirmed — the 90-day median is October's spike ($9.5k-$14.2k); PSA 9
  //    sold $3,550 Dec 11, $4,700 Dec 3, $3,850 Nov 12 (PriceCharting Grade 9 $3,688). Root cause (a 90-day median over a spike
  //    the last sale sits at 0.37x of, just inside c-last's 0.33) is open.
  { tk: "trk", key: "md99", grade: "psa9", read: "2026-12-17", why: "v-verifier", note: "Price Truth Dec 17 2026: verifier needs_validation; PC Grade 9 $5,889, PokeInvest $2,800 vs our $7,441.79 (n2/90d, last Nov 1)" },
  { tk: "trk", key: "gyc2", grade: "psa9", read: "2026-12-17", why: "v-verifier", note: "Price Truth Dec 17 2026: Unlimited PSA 9 sold $1,300-$1,400 Nov 18-Dec 9 vs our $3,575 (1st Ed PSA 9 $2,650 Dec 14)" },
  { tk: "trk", key: "arc97", grade: "psa9", read: "2026-12-17", why: "v-verifier", note: "Price Truth Dec 17 2026: PSA 9 sold $3,550-$4,700 Nov 12-Dec 11 vs our $9,500 (90d median of October spike)" },
  // Price Truth Dec 21 2026 (sweep [3b], verifier Dec 21): BS1E Chansey #3 PSA 9 $3,260 on 3 sales in 90 days was a c-last hold at
  // the Dec 7 read and printed from the Dec 14 read. Verifier needs_validation: the basket carries a German PSA 9 ($549.54 Nov 8)
  // next to English PSA 9s of $3,260 (Dec 6) and $5,699 (Oct 9); without it two sales remain (median $4,479.50). Held to the next read.
  { tk: "bs1e", key: "3", grade: "psa9", read: "2026-12-13", why: "v-verifier", note: "Price Truth Dec 21 2026: verifier needs_validation; German PSA 9 $549.54 in a 3-sale basket (English $3,260 / $5,699)" },
  // Price Truth Dec 24 2026 (verifier confirmed): AQ03 Nidoking H18 PSA 10 $11,999.99 on 3 sales/90d (last on file Sep 24) vs
  // PriceCharting PSA 10 $5,535.61, Jul-Sep sales $3,050-$8,999; NR1E Celebi #3 PSA 9 $2,500 (last on file Oct 15) misses the
  // Dec 13 PSA 9 sales of $1,053.53 and $1,082.50 (PriceCharting Grade 9 $919.97). Both hold to the next read.
  { tk: "aq03", key: "H18", grade: "psa10", read: "2026-12-13", why: "v-verifier", note: "Price Truth Dec 24 2026: verifier confirmed; PC PSA 10 $5,535.61 vs $11,999.99 median" },
  { tk: "nr1e", key: "3", grade: "psa9", read: "2026-12-13", why: "v-verifier", note: "Price Truth Dec 24 2026: verifier confirmed; Dec 13 PSA 9 sales $1,053.53/$1,082.50 vs $2,500 median" },
  // Price Truth Dec 28 2026 (sweep [3b], verifier confirmed). The Dec 24 GSTAR board read released two PSA 9 cells:
  //  - POP Series 5 Umbreon Gold Star #17 PSA 9 $33,850.50 (n4/90d, "last" $2,701 Dec 18): the basket carries a sealed PSA 9
  //    booster pack ($2,701) and a Celebrations Classic Collection reprint ($129.14 Nov 22); the real PSA 9 sales were $65,000
  //    Dec 4 and $76,100 Oct 5. The pack row is now dropped by the ladder's title filter (build-card-ladder.mjs); the reprint is open.
  //  - Double Crisis Team Magma's Groudon EX #15 PSA 9 $896.59 (n3/30d, last $791.86 Dec 20): English PSA 9 sales Feb-Nov 2026 ran
  //    $2,275-$9,875; the ~$1,000 rows carry Portuguese titles (a language leak). Held to the next board read.
  { tk: "gstar", key: "popseries5-17", grade: "psa9", read: "2026-12-24", why: "v-verifier", note: "Price Truth Dec 28 2026: verifier confirmed; sealed pack + Celebrations reprint in a 4-sale basket, real PSA 9 $65,000 Dec 4" },
  { tk: "gstar", key: "doublecrisis-15", grade: "psa9", read: "2026-12-24", why: "v-verifier", note: "Price Truth Dec 28 2026: verifier confirmed; English PSA 9 $2,275-$9,875 Feb-Nov vs $896.59 (Portuguese rows)" },
];
export function verifierHoldTicker(tk, cards, fileDay) {
  const held = [];
  for (const h of VERIFIER_HOLDS) {
    if (h.tk !== String(tk).toLowerCase()) continue;
    const c = cards && cards[h.key]; if (!c || typeof c !== "object") continue;
    const asOf = c.asOf || fileDay; if (!asOf || asOf > h.read) continue;
    const x = c[h.grade]; if (!x || x.held || (x.m == null && x.m365 == null && !x.last)) continue;
    held.push({ key: h.key, grade: h.grade, why: h.why, m: x.m, m365: x.m365, last: x.last });
    c[h.grade] = holdCell(x, h.why);
  }
  return held;
}

// applies the guards to every card of one ticker in place. raws: Map(key -> raw mark), hists: { key: [[month, …, psa10]] }.
// Returns the list of held cells [{ key, grade, why, m, last }].
export function guardTicker(cards, raws, hists) {
  const held = [];
  for (const [key, c] of Object.entries(cards || {})) {
    const why = guardCard(c, raws.get(String(key)), pcOf(hists && hists[key], c && c.asOf));
    for (const [k, w] of Object.entries(why)) {
      held.push({ key, grade: k, why: w, m: c[k].m, m365: c[k].m365, last: c[k].last });
      c[k] = holdCell(c[k], w);
    }
  }
  return held;
}
