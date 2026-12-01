#!/usr/bin/env node
// tools/price-engine/deals.mjs — the Deals screener: Buy It Now listings priced BELOW THE MARK (Oct 23 2026).
//
// Mo, Oct 23 2026 ("go on A1"), from the TCGBerg read (claude/cos/competitor-tcgberg-2026-10-23.md): a fixed-price
// listing under our own dated sold mark is the one row on the site whose only job is an eBay click with buying intent.
// The Auction Desk covers auctions; this covers Buy It Now.
//
// What it does, per run (GitHub Action deals.yml, 2x/day — was 3x until Oct 23 evening, see the budget note below):
//   1. Candidates — the cards we already mark on dated SOLD comps:
//        • every live Pokémon set index basket (data/cards/<tk>.json): the top RAW_PER_TICKER cards by weight whose
//          raw mark is fresh and >= RAW_MIN_MARK;
//        • their PSA 10 / PSA 9 graded marks (data/cards/g-<tk>.json) when the mark is a 30-day median (basis "30d");
//        • the Bowman watchlist (data/watchlist.json) against data/feed/sold-marks.json (>= 3 sales in 30 days).
//   2. One /api/comps call per candidate (our own endpoint, tool header, customid=deals): Buy It Now only, inside the
//      price band [FLOOR x mark .. UNDER x mark], cheapest first. The band is what keeps this at ~250 Browse calls a run.
//      BUDGET (Oct 23 2026, Mo attended — the homepage auctions tile went dark on "eBay 429"): every Browse call on the
//      site spends ONE 5,000/day keyset quota (api/_lib/ebay-budget.js has the ledger and the lane floors). This lane is
//      the first to stop: /api/comps answers 503 "budget" to customid=deals once the keyset has <= 2,600 calls left, the
//      run asks /api/ebay-quota before it starts and every 25 calls, candidates are interleaved by ticker so a cut run
//      still covers every set, and --max-calls (default 300) is a hard ceiling per run. Two runs a day, not three.
//   3. Verification, each stage logged by reason (the TCGBerg cascade, our rules):
//        L1 exact card — name tokens + card number in the title (Pokémon) / the engine's verifyListings (Bowman);
//        L2 variant — 1st Edition / Shadowless / Unlimited / language / reverse / promo must not contradict the basket;
//        L3 grade — PSA rows: the title names exactly that PSA grade and no other grader; raw rows: no grading words;
//        L4 condition — raw rows must be Ungraded/New with no damage words in the title (eBay's summary field only
//                       says Ungraded/Graded); PSA rows must not be marked Ungraded.
//   4. Deal = (price + shipping) <= UNDER x mark AND >= FLOOR x mark (deeper than that is a mislabel or damage, not a
//      deal — held back, counted). Top KEEP_PER_CARD per card+grade, sorted by discount.
//   5. Writes ONE file (--out; the Action publishes it as data/feed/deals-latest.json on main), derived rows only: our ids, numbers, the affiliate URL, image URL, end time, seller
//      feedback. NO listing titles (R17/R20 feed hygiene — same as the nightly feed).
//
// Mark freshness gates: raw <= RAW_MAX_AGE_DAYS, graded <= GRADED_MAX_AGE_DAYS, Bowman lastSale <= 30d.
//
//   node tools/price-engine/deals.mjs --out price-data/data/deals-latest.json
//   node tools/price-engine/deals.mjs --dry --tickers BS99,PRIS25 --limit 20     (no file, prints counts)
//   node tools/price-engine/deals.mjs --refilter data/feed/deals-latest.json      (offline: re-checks an existing feed's slab rows
//        against today's g-<tk>.json and the guards below, drops what fails, no eBay calls)
//
// Graded yardstick guards (Nov 3 2026, price-truth backlog): a slab row is never priced against a ladder cell the guards held
// (build-card-ladder.mjs → tools/lib/ladder-guard.mjs; held cells carry no .m); a slab deal must also sit below the cell's own
// last title-verified sale when that sale is <= 30 days old and below the mark (SK03 #150: $25,006 printed "31% below" a
// $36,000 mark the day after a $22,100 sale); and nothing deeper than 40% under prints unless the ladder file passed the guards.
//
// Env: SITE_URL (default https://www.shopcardhub.com). Nothing secret — eBay auth lives behind /api/comps.

import fs from "node:fs";
import path from "node:path";
import { lateUrl, lateTagged } from "../../api/_lib/epn-link.js";
import { yardstickCheck, currentMark } from "../../api/_lib/deal-yardstick.js";
import { fileURLToPath } from "node:url";
import { verifyListings } from "./snapshot-free.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SITE = (process.env.SITE_URL || "https://www.shopcardhub.com").replace(/\/$/, "");
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const DRY = args.includes("--dry");
const OUT = arg("--out", "price-data/data/deals-latest.json");
const ONLY = (arg("--tickers", "") || "").split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
const LIMIT = parseInt(arg("--limit", "0"), 10) || 0;          // cap candidates (testing)
const PAUSE_MS = parseInt(arg("--pause", "650"), 10);
const MAX_CALLS = parseInt(arg("--max-calls", "300"), 10) || 300;   // hard ceiling of Browse calls per run (budget, Oct 23)
const COUNT_ONLY = args.includes("--count");                          // print the candidate count and exit (no calls)
const BUDGET_EVERY = 25;                                              // re-read /api/ebay-quota every N calls
const MIN_COVERAGE_TO_WRITE = 0.6;                                    // a budget/cap stop writes the feed only past this share

// ---- tunables (all named here, all printed into the feed's `rules` block) ----
const RAW_PER_TICKER = 6, G10_PER_TICKER = 3, G9_PER_TICKER = 2, KEEP_PER_CARD = 2;   // 8/4/3 until Oct 23 (361 calls a run); 6/3/2 fits the budget
const RAW_MIN_MARK = 25, GRADED_MIN_MARK = 40;
const RAW_MAX_AGE_DAYS = 14, GRADED_MAX_AGE_DAYS = 21, BOWMAN_MAX_AGE_DAYS = 30;
// First full read (Oct 23 2026, 105 modern-Pokémon candidates): the raw sold mark (PriceCharting ungraded) sits ~10-15% above
// the eBay Buy It Now floor on modern cards, so "3% under" would have printed 139 raw rows — a shelf, not a screen. Raw rows
// must be 10% under; slabs (30-day PSA median of eBay sales, closer to the ask side) 5%. Floors: 55% — a PSA 10 at 46% of
// its 30-day median is where mislabels live, and the page would rather miss one real steal than print one fake.
const UNDER = { raw: 0.90, psa9: 0.95, psa10: 0.95, bowman: 0.90, sealed: 0.95 };
const FLOOR = { raw: 0.65, psa9: 0.55, psa10: 0.55, bowman: 0.55, sealed: 0.65 };   // deeper = mislabel/damage, held back
// Vintage raw (set released before VINTAGE_BEFORE): the second full read (78 WOTC-era candidates) printed 81 raw rows
// clustered at -40..-50% — played copies whose sellers said nothing, against a clean-sale mark. A raw vintage row only
// counts when the title itself claims the condition (NM / near mint / mint / pack fresh) and sits no deeper than -25%.
const VINTAGE_BEFORE = 2010;
const VINTAGE_RAW_FLOOR = 0.75;
const NM_CLAIM = /\b(nm|near\s?mint|mint|pack\s?fresh)\b/;
const MIN_SELLER_SCORE = 10;              // feedback count; a 100% seller with 2 reviews is not a trust signal
const MIN_SELLER_PCT = 97;                // below this the listing is dropped (believability)
const LAST_SALE_MAX_AGE_DAYS = 30;        // a slab deal must also be under the cell's own last sale when that sale is this fresh
const DEEP_NEEDS_GUARD = 0.40;            // deeper than this under the mark prints only against a guard-checked ladder file
// Price Truth, Nov 7 2026: a deep row (more than DEEP_NEEDS_GUARD under) also needs a FRESH yardstick that its own last sale
// does not contradict. The ladder is read weekly; when a read is missed, a 30-day median from 12+ days ago in a falling market
// printed "-44%" / "-40%" rows (SK03 Kabutops #150 PSA 10: median $35,999.50 of 6 dated Oct 27, but the last sale Oct 24 was
// $22,100; TH26 Charizard #4 PSA 10: median $2,017.43 dated Oct 26). Hold, never re-price: the row comes back on its own once a
// fresh ladder read confirms the mark.
const DEEP_MAX_MARK_AGE_DAYS = 10;        // a deep row's graded yardstick must be at most this old
const DEEP_LAST_SALE_GAP = 0.25;          // ... and the cell's fresh last sale must sit no more than this far under the mark
// Price Truth, Nov 9 2026 (the Nov 7 rule left a gap): TH26 Charizard #4 PSA 10 printed "$1,220 · 40% under" the Oct 26 median
// ($2,017.43) at -39.5%, one hair inside the deep line, while 22 PSA 10 sales Nov 5-9 ran $820-$1,180 (PriceCharting PSA 10 $955.99,
// verifier Nov 9): the "deal" sat above the market. When the ladder read is missed (Nov 2, Nov 9) a 14-day-old 30-day median in a
// falling release-year set makes every listing look cheap. Two more data-quality holds on a STALE yardstick (older than
// DEEP_MAX_MARK_AGE_DAYS), same family as the Nov 7 rule (CoS ruling (8), Nov 8: a data-quality hold, not /deals methodology):
//   (a) a row more than STALE_SLAB_UNDER under it is held;
//   (b) any row is held when the card's own set index (data/indices.json) has fallen more than STALE_SET_DROP since the
//       yardstick's date: the set's own moves contradict the old graded median.
// Hold, never re-price: rows return on their own once a fresh ladder read is on file. No mark, level or weight changes.
const STALE_SLAB_UNDER = 0.25;            // (a)
const STALE_SET_DROP = 0.10;              // (b)
// Price Truth, Nov 11 2026 (third pass on the same class; (a)/(b) left a gap): with the ladder read missed again, the Oct 26
// yardstick was 16 days old and the screen printed 28 slab rows "N% under" it in sets that had NOT fallen 10%. The verifier
// (PriceCharting / pokeprices sold lists Nov 2-11) found 6 of 9 cards checked at or above the current market: CZ23 Mew GG10
// PSA 10 $899.99 "17% under $1,087.50" while PSA 10s sold $695-$720 on Nov 6; AH26 Pikachu ex #276 PSA 9 $599 "20% under $750"
// vs a ~$600 median Nov 8-11; TU19 Gengar & Mimikyu #165 PSA 10 $6,618.99 above every sale Nov 2-4. A per-card yardstick older
// than STALE_SLAB_ALL_DAYS cannot back any "under the mark" claim, so (c): every slab row on it is held. Hold, never re-price:
// the rows return on their own at the next ladder read. Data-quality hold, same family as (a)/(b) (CoS ruling (8), Nov 8).
const STALE_SLAB_ALL_DAYS = 14;           // (c)

const read = (f) => JSON.parse(fs.readFileSync(path.join(REPO, f), "utf8"));
const exists = (f) => fs.existsSync(path.join(REPO, f));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const today = () => new Date().toISOString().slice(0, 10);
const ageDays = (d) => (d ? Math.round((Date.now() - new Date(d).getTime()) / 864e5) : Infinity);
const round2 = (x) => Math.round(x * 100) / 100;

// ---- title normalisation + verification ----
const norm = (s) => String(s || "").toLowerCase().replace(/[’']s\b/g, "").replace(/[^a-z0-9/#&. ]+/g, " ").replace(/\s+/g, " ").trim();
const NAME_STOP = new Set(["holo", "card", "pokemon", "the"]);
const nameTokens = (name) => norm(name).replace(/[/#&.]/g, " ").split(" ").filter((t) => t.length >= 4 && !NAME_STOP.has(t));
const numRe = (num) => {
  const n = String(num || "").trim();
  if (!n) return null;
  if (/^[a-z]+\s*\d+$/i.test(n)) { const m = /^([a-z]+)\s*(\d+)$/i.exec(n); return new RegExp(`\\b${m[1].toLowerCase()}\\s?0*${m[2]}(?![0-9])`); }
  if (/^\d+$/.test(n)) return new RegExp(`(^|[^0-9/.$])0*${n}(?![0-9])`);
  return new RegExp(`\\b${n.toLowerCase().replace(/[^a-z0-9]/g, "")}\\b`);
};
const LANG_BAD = /\b(japanese|japan|korean|chinese|german|french|italian|spanish|portuguese|jpn|\bjp\b|kor|ita|ger|deutsch)\b/;
const RAW_BAD = /\b(psa|bgs|sgc|cgc|tag|ace|beckett|graded|slab|gem\s?mint|reprint|digital|custom|proxy|lot|bulk|pick|choose|bundle|set\s?of|jumbo|oversize|sticker|signed|autograph|auto|error|miscut|misprint|test\s?print|prerelease|staff|world\s?championship|rc\b|rookie)\b/;
// eBay's trading-card condition field only says "Ungraded" / "Graded" in item summaries (checked Oct 23 2026), so the
// condition gate is: raw rows must be Ungraded (or New), graded rows must not be Ungraded, and the TITLE carries the
// damage screen. "READ" in a title means "read the description" — it is a damage flag in this hobby, so it is one here.
const RAW_DAMAGE = /\b(hp|mp|lp|dmg|damaged|damage|played|crease|creased|whitening|scratch|scratched|bent|water|stain|stained|ding|dinged|edge\s?wear|peel|peeling|poor|fair|read|excellent|very good|moderately|heavily|lightly|for\s?parts)\b/;
const GRADED_BAD = /\b(reprint|digital|custom|proxy|lot|bulk|pick|choose|bundle|set\s?of|jumbo|oversize|sticker|signed|autograph|error|miscut|misprint|test\s?print|prerelease|staff|world\s?championship)\b/;
const OTHER_GRADER = /\b(bgs|cgc|sgc|ace|beckett|tag\s?\d|tag\s?grad|pgi|cga|hga|gma|mnt)\b/;
const VARIANT = {
  first: /\b(1st|first)\s?(ed|edition)\b/,
  shadowless: /\bshadowless\b/,
  base2: /\b(base\s?set\s?2|bs2|legendary\s?collection|celebrations|xy\s?evolutions|151)\b/,
  reverse: /\breverse\b/,
  promo: /\b(promo|black\s?star|pokemon\s?center|pokémon\s?center|cosmos|stamped|league)\b/,
};

function verifyPokemon(l, c, grade, ed, wotc, vintage) {
  const t = norm(l.title);
  const toks = nameTokens(c.name);
  const miss = toks.find((tok) => !t.includes(tok));
  if (miss) return "L1 name token " + miss;
  const nr = numRe(c.num); if (nr && !nr.test(t)) return "L1 card number " + c.num;
  const q = norm(c.q);
  if (!LANG_BAD.test(q) && LANG_BAD.test(t)) return "L2 language";
  if (!VARIANT.reverse.test(q) && VARIANT.reverse.test(t)) return "L2 reverse holo";
  if (!VARIANT.promo.test(q) && VARIANT.promo.test(t)) return "L2 promo";
  if (wotc) {
    if (ed === "unl" && (VARIANT.first.test(t) || VARIANT.shadowless.test(t))) return "L2 edition (1st/shadowless on an unlimited ticker)";
    if (ed === "1st" && !VARIANT.first.test(t)) return "L2 edition (no 1st edition in title)";
    if (ed === "shadowless" && (!VARIANT.shadowless.test(t) || VARIANT.first.test(t))) return "L2 edition (shadowless ticker)";
    if (/\bbase set\b/.test(q) && VARIANT.base2.test(t)) return "L2 other set";
  }
  if (grade === "raw") {
    if (RAW_BAD.test(t)) return "L3 graded/other words: " + RAW_BAD.exec(t)[0];
    if (RAW_DAMAGE.test(t)) return "L4 damage word: " + RAW_DAMAGE.exec(t)[0];
    const cond = String(l.condition || "").toLowerCase();
    if (cond && !/ungraded|near mint|like new|^new\b|brand new/.test(cond)) return "L4 condition (" + cond + ")";
    if (vintage && !NM_CLAIM.test(t)) return "L4 vintage raw without an NM claim";
  } else {
    const cond = String(l.condition || "").toLowerCase();
    if (/ungraded/.test(cond)) return "L4 condition says ungraded on a PSA row";
    const g = grade === "psa10" ? 10 : 9;
    const gre = new RegExp(`\\bpsa\\s?${g}(?![0-9.])`);
    if (!gre.test(t)) return "L3 no PSA " + g + " in title";
    const other = t.replace(gre, " ");
    if (/\bpsa\s?\d/.test(other)) return "L3 another PSA grade in title";
    if (OTHER_GRADER.test(t)) return "L3 other grader";
    if (GRADED_BAD.test(t)) return "L3 blocklist: " + GRADED_BAD.exec(t)[0];
  }
  return null;
}

function verifyBowman(l, card) {
  const { verified, rejected } = verifyListings([l], card, card.label, { mode: "FIXED_PRICE" });
  if (!verified.length) return (rejected[0] && rejected[0].why) || "engine filter";
  if (card.cardType === "sealed") {
    const cond = String(l.condition || "").toLowerCase();
    if (!/new|sealed/.test(cond)) return "L4 condition not new (" + (cond || "unstated") + ")";
    if (/\b(open|opened|empty|no packs|loose|resealed)\b/.test(norm(l.title))) return "L4 opened";
    return null;
  }
  const t = norm(l.title);
  if (RAW_DAMAGE.test(t)) return "L4 damage word: " + RAW_DAMAGE.exec(t)[0];
  const cond = String(l.condition || "").toLowerCase();
  if (cond && !/ungraded|near mint|like new|^new\b|brand new/.test(cond)) return "L4 condition (" + cond + ")";
  return null;
}

// ---- candidates ----
function candidates() {
  const out = [];
  const idx = read("data/indices.json");
  for (const [tk, v] of Object.entries(idx)) {
    if (!v || typeof v !== "object" || v.status !== "live") continue;
    if (ONLY.length && !ONLY.includes(tk)) continue;
    const f = `data/cards/${tk.toLowerCase()}.json`;
    if (!exists(f)) continue;
    const b = read(f);
    const cards = (b.cards || []).filter((c) => c && typeof c === "object" && c.q);
    const year = parseInt(String(v.releaseDate || "").slice(0, 4), 10);
    const base = { tk, idx: v.name || b.name, page: v.page || b.page, ed: b.ed || null, wotc: !!b.wotc, vintage: Number.isFinite(year) && year < VINTAGE_BEFORE };
    const live = cards.filter((c) => Number.isFinite(c.raw) && !c.screened && c.raw >= RAW_MIN_MARK && ageDays(c.rawAsOf) <= RAW_MAX_AGE_DAYS)
      .sort((a, b2) => (b2.w || 0) - (a.w || 0)).slice(0, RAW_PER_TICKER);
    for (const c of live) out.push({ ...base, kind: "pokemon", grade: "raw", card: c, mark: c.raw, markAsOf: c.rawAsOf, markN: c.n30 ?? null, markBasis: `${b.window || 30}d median of clean ungraded sales`, q: c.q, categoryIds: "183454" });
    const gf = `data/cards/g-${tk.toLowerCase()}.json`;
    if (exists(gf)) {
      const g = read(gf).cards || {};
      const byKey = new Map(cards.map((c) => [String(c.key ?? c.num), c]));
      for (const [grade, per] of [["psa10", G10_PER_TICKER], ["psa9", G9_PER_TICKER]]) {
        const rows = [];
        for (const [key, gc] of Object.entries(g)) {
          if (!gc || typeof gc !== "object") continue;
          const m = gc[grade]; const c = byKey.get(String(key));
          if (!c || !m || m.held || m.basis !== "30d" || !Number.isFinite(m.m) || m.m < GRADED_MIN_MARK || ageDays(gc.asOf) > GRADED_MAX_AGE_DAYS) continue;
          rows.push({ ...base, kind: "pokemon", grade, card: c, mark: m.m, markAsOf: gc.asOf, markN: m.n, markBasis: `30d median of ${m.n} ${grade === "psa10" ? "PSA 10" : "PSA 9"} sales`, q: `${c.q} psa ${grade === "psa10" ? 10 : 9}`, categoryIds: "183454" });
        }
        rows.sort((a, b2) => b2.mark - a.mark);
        out.push(...rows.slice(0, per));
      }
    }
  }
  // Bowman watchlist vs sold marks
  if (!ONLY.length || ONLY.includes("BOWMAN")) {
    try {
      const wl = read("data/watchlist.json").cards || [];
      const uni = read("data/price-universe.json").cards || [];
      const sm = (read("data/feed/sold-marks.json").cards || []);
      const smBy = new Map(sm.map((r) => [r.key, r]));
      const uniBy = new Map(uni.map((u) => [u.key, u]));
      for (const c of wl) {
        if (!c || c.source !== "ebay" || !c.id || !c.query) continue;
        const u = uniBy.get(`bangers:${c.id}`); if (!u || !u.path) continue;
        const r = smBy.get(`sold:${u.path}`); if (!r || !Number.isFinite(r.last) || (r.n30 || 0) < 3 || ageDays(r.lastSale) > BOWMAN_MAX_AGE_DAYS) continue;
        const sealed = c.cardType === "sealed";
        out.push({ tk: sealed ? "SEALED" : "BOWMAN", idx: sealed ? "Sealed product" : "Bowman watchlist", page: c.slug ? "/" + c.slug : "/bowman-bangers", kind: "bowman", grade: sealed ? "sealed" : "raw", card: { id: c.id, name: c.label, num: null, q: c.query, path: null }, wlCard: c, mark: r.last, markAsOf: r.lastSale, markN: r.n30, markBasis: r.basis, q: c.query, categoryIds: c.categoryIds || null });
      }
    } catch (e) { console.warn("bowman candidates skipped: " + e.message); }
  }
  // Interleave by ticker (round-robin, each ticker's own order kept) so a run cut short by the budget or --max-calls has
  // still screened the top of every set rather than all of the first sets and none of the last.
  const byTk = new Map();
  for (const c of out) { if (!byTk.has(c.tk)) byTk.set(c.tk, []); byTk.get(c.tk).push(c); }
  const mixed = [];
  for (let depth = 0; mixed.length < out.length; depth++) for (const list of byTk.values()) if (list[depth]) mixed.push(list[depth]);
  // Page-row cards first (Deal Hunter, Goal League S1, Oct 29 2026). The run stops at --max-calls 300 of ~367
  // candidates, and the cut fell on the PSA 9 rows of exactly the cards /js/deal-row.js shows on the worth pages
  // (Oct 29: Mega Darkrai ex #120 PSA 9 at 312, Charizard ex #199 PSA 9 at 317, Umbreon VMAX #215 PSA 9 at 326).
  // ORDER only: the candidate set, --max-calls, --pause, thresholds and the output schema are unchanged.
  // Keep in step with the data-deal-cards / data-deal-tk attributes on those pages.
  const PRIORITY_CARDS = new Set(["evs21-215", "pb26-116", "pb26-120", "sv151-199", "sv151-183", "pf25-125", "pf25-130", "ah26-294"]);
  const PRIORITY_TICKERS = new Set(["PB26", "CR26"]);
  const first = (c) => PRIORITY_CARDS.has(c.card && c.card.id) || PRIORITY_TICKERS.has(c.tk);
  const ordered = mixed.filter(first).concat(mixed.filter((c) => !first(c)));
  return LIMIT ? ordered.slice(0, LIMIT) : ordered;
}

// ---- budget (api/_lib/ebay-budget.js via /api/ebay-quota) ----
async function budgetOk() {
  try {
    const r = await fetch(SITE + "/api/ebay-quota?lane=deals&need=" + BUDGET_EVERY, { headers: { Accept: "application/json", "x-shopcardhub-client": "tool" } });
    if (!r.ok) return { ok: true, note: "quota endpoint HTTP " + r.status + " - proceeding" };
    const j = await r.json();
    const b = j.browse || {};
    return { ok: !j.asked || j.asked.ok !== false, note: b.limit ? `${b.remaining} of ${b.limit} Browse calls left (resets ${b.reset || "?"})` : (j.error || "quota unknown") };
  } catch (e) { return { ok: true, note: "quota read failed (" + e.message + ") - proceeding" }; }
}
class BudgetStop extends Error {}

// ---- fetch ----
async function comps(cand) {
  const tier = cand.kind === "bowman" ? cand.grade === "sealed" ? "sealed" : "bowman" : cand.grade;
  const floor = cand.vintage && cand.grade === "raw" ? VINTAGE_RAW_FLOOR : FLOOR[tier], under = UNDER[tier];
  const lo = Math.max(1, Math.floor(cand.mark * floor)), hi = Math.floor(cand.mark * under);
  if (hi <= lo) return { listings: [], floor, under };
  const u = new URL(SITE + "/api/comps");
  u.searchParams.set("q", cand.q); u.searchParams.set("buying", "FIXED_PRICE"); u.searchParams.set("price", `${lo}..${hi}`);
  u.searchParams.set("sort", "price"); u.searchParams.set("limit", "50"); u.searchParams.set("customid", "deals");
  if (cand.categoryIds) u.searchParams.set("category_ids", cand.categoryIds);
  const r = await fetch(u, { headers: { Accept: "application/json", "x-shopcardhub-client": "tool" } });
  if (r.status === 503) { const j = await r.json().catch(() => ({})); if (j && j.budget) throw new BudgetStop(j.detail || "budget"); }
  if (!r.ok) throw new Error(`/api/comps -> HTTP ${r.status}`);
  const j = await r.json();
  return { listings: j.listings || [], floor, under };
}

function score(row) {
  // transparent, three parts: discount depth, seller trust, buyability. Printed, never hidden.
  let s = Math.min(40, Math.round(-row.disc * 200));                     // -10% -> 20, -20%+ -> 40
  const pct = Number(row.seller && row.seller.pct); const n = Number(row.seller && row.seller.score);
  s += pct >= 99.5 && n >= 500 ? 30 : pct >= 99 && n >= 100 ? 22 : pct >= 98 ? 12 : 4;
  s += row.ship === 0 ? 15 : row.shipUnknown ? 0 : 8;
  s += row.condStated ? 15 : 5;
  return s;
}

// ---- graded yardstick guards (shared by the screen and --refilter) ----
const gCache = new Map();
function gDoc(tk) {
  const f = `data/cards/g-${String(tk).toLowerCase()}.json`;
  if (!gCache.has(f)) gCache.set(f, exists(f) ? read(f) : null);
  return gCache.get(f);
}
// the set index's move from its last level on or before `since` to its newest level (null when it can't be read)
let idxCache = null;
function setDropSince(tk, since) {
  if (idxCache === null) idxCache = exists("data/indices.json") ? read("data/indices.json") : {};
  const h = idxCache[String(tk).toUpperCase()] && idxCache[String(tk).toUpperCase()].history;
  if (!Array.isArray(h) || !h.length || !since) return null;
  const before = h.filter((e) => e && e.date <= since && e.level > 0);
  const last = h[h.length - 1];
  if (!before.length || !(last.level > 0)) return null;
  return last.level / before[before.length - 1].level - 1;
}
// null = the slab row may print; otherwise the reason it may not
function slabCheck(tk, key, grade, total, mark, under) {
  const doc = gDoc(tk), gc = doc && doc.cards && doc.cards[String(key)], x = gc && gc[grade];
  if (!x || x.held || !Number.isFinite(x.m)) return "G held or no mark";
  if (Math.abs(x.m - mark) > 0.011) return "G mark changed";
  if (x.last && Number.isFinite(x.last.p) && x.last.p < mark && ageDays(x.last.d) <= LAST_SALE_MAX_AGE_DAYS && total >= x.last.p) return "G at or above the last sale";
  if (total / mark - 1 < -DEEP_NEEDS_GUARD && !(doc.guard && doc.guard.v >= 1)) return "G deep vs an unguarded mark";
  if (ageDays(gc.asOf || doc.day) > STALE_SLAB_ALL_DAYS) return "G mark older than 14 days";
  if (ageDays(gc.asOf) > DEEP_MAX_MARK_AGE_DAYS) {
    if (total / mark - 1 < -STALE_SLAB_UNDER) return "G >25% under a stale mark";
    const drop = setDropSince(tk, gc.asOf);
    if (drop != null && drop < -STALE_SET_DROP) return "G stale mark, set index down since";
  }
  if (total / mark - 1 < -DEEP_NEEDS_GUARD) {
    if (ageDays(gc.asOf) > DEEP_MAX_MARK_AGE_DAYS) return "G deep vs a stale mark";
    if (x.last && Number.isFinite(x.last.p) && ageDays(x.last.d) <= LAST_SALE_MAX_AGE_DAYS && x.last.p / mark - 1 < -DEEP_LAST_SALE_GAP) return "G deep vs a mark its last sale contradicts";
  }
  return null;
}

const MAX_CONSECUTIVE_ERRORS = 15, MAX_ERROR_SHARE = 0.25; // breaker; see main()

async function main() {
  const cands = candidates();
  if (COUNT_ONLY) { const per = {}; for (const c of cands) per[c.tk] = (per[c.tk] || 0) + 1; console.log(JSON.stringify({ candidates: cands.length, perTicker: per })); return; }
  const counts = { candidates: cands.length, calls: 0, scanned: 0, verified: 0, deals: 0, heldBelowFloor: 0, errors: 0, rejected: {}, screened: 0, stopped: null };
  const rows = [];
  const t0 = Date.now();
  let consecutiveErrors = 0;
  const b0 = await budgetOk();
  console.log(`budget: ${b0.note}`);
  if (!b0.ok) { console.log(`::notice::deals lane skipped - the eBay budget floor is reached before the first call (${b0.note}); the previous feed stays live`); process.exit(0); }   // a designed skip, not a failure (desk Oct 30 2026: the evening run hit this 4 nights running and red-X'd Mo's inbox)
  for (const [i, cand] of cands.entries()) {
    if (counts.calls >= MAX_CALLS) { counts.stopped = `--max-calls ${MAX_CALLS} reached`; console.warn(`! ${counts.stopped} at candidate ${i + 1}/${cands.length}`); break; }
    if (counts.calls && counts.calls % BUDGET_EVERY === 0) { const b = await budgetOk(); if (!b.ok) { counts.stopped = "budget: " + b.note; console.warn(`! ${counts.stopped}`); break; } }
    let listings = [], floor = 0.55, under = 0.9;
    try { ({ listings, floor, under } = await comps(cand)); counts.calls++; consecutiveErrors = 0; }
    catch (e) {
      if (e instanceof BudgetStop) { counts.stopped = "budget: " + e.message; console.warn(`! ${counts.stopped}`); break; }
      counts.errors++; consecutiveErrors++;
      console.warn(`  ! ${cand.tk} ${cand.card.name} ${cand.grade}: ${e.message}`);
      // Breaker (CoS desk, Oct 23): the Browse quota ran out twice this week (Oct 21, Oct 23) and every call then
      // answers 502/429. Stop spending calls into the wall, and never publish an error-wiped feed over a good one.
      if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) { console.error(`::error::${consecutiveErrors} /api/comps errors in a row (quota?) - stopping, feed NOT written; the previous feed stays live`); process.exit(1); }
      await sleep(PAUSE_MS * 2); continue;
    }
    counts.scanned += listings.length;
    counts.screened = i + 1;
    const kept = [];
    for (const l of listings) {
      if (l.buyingOption && l.buyingOption !== "FIXED_PRICE") continue;
      const why = cand.kind === "bowman" ? verifyBowman(l, cand.wlCard) : verifyPokemon(l, cand.card, cand.grade, cand.ed, cand.wotc, cand.vintage);
      if (why) { const k = why.split(" ").slice(0, 2).join(" "); counts.rejected[k] = (counts.rejected[k] || 0) + 1; continue; }
      const price = Number(l.price); if (!Number.isFinite(price) || price < 1) continue;
      const shipUnknown = !Number.isFinite(l.shipping);
      const ship = shipUnknown ? 0 : Number(l.shipping);
      const total = round2(price + ship);
      const sellerPct = Number(l.seller && l.seller.feedbackPct);
      const sellerN = Number(l.seller && l.seller.feedbackScore);
      if ((Number.isFinite(sellerPct) && sellerPct < MIN_SELLER_PCT) || (Number.isFinite(sellerN) && sellerN < MIN_SELLER_SCORE)) { counts.rejected["seller feedback"] = (counts.rejected["seller feedback"] || 0) + 1; continue; }
      counts.verified++;
      if (total > cand.mark * under) continue;
      if (total < cand.mark * floor) { counts.heldBelowFloor++; continue; }
      if (cand.kind === "pokemon" && cand.grade !== "raw") { const g = slabCheck(cand.tk, cand.card.key ?? cand.card.num, cand.grade, total, cand.mark, under); if (g) { counts.rejected[g] = (counts.rejected[g] || 0) + 1; continue; } }
      const row = {
        tk: cand.tk, idx: cand.idx, page: cand.page, kind: cand.kind, grade: cand.grade,
        cardId: cand.card.id, card: cand.card.name, num: cand.card.num || null,
        cardHref: cand.kind === "pokemon" ? `/card?id=${encodeURIComponent(cand.card.id)}` : cand.page,
        price, ship: shipUnknown ? null : ship, shipUnknown, total,
        mark: round2(cand.mark), markAsOf: cand.markAsOf, markN: cand.markN, markBasis: cand.markBasis,
        disc: round2(total / cand.mark - 1),
        url: lateUrl(l.url, "deals"), image: l.image || null, ends: l.endDate || null,   // no finished EPN link in a public file (api/_lib/epn-link.js)
        vintage: !!cand.vintage, cond: l.condition || null, condStated: /near mint|like new|new|graded/i.test(String(l.condition || "")),
        seller: l.seller ? { pct: l.seller.feedbackPct ?? null, score: l.seller.feedbackScore ?? null } : null,
      };
      row.score = score(row);
      kept.push(row);
    }
    kept.sort((a, b) => a.disc - b.disc);
    const top = kept.slice(0, KEEP_PER_CARD);
    counts.deals += top.length; rows.push(...top);
    if (top.length) console.log(`  ${cand.tk} ${cand.card.name} ${cand.grade}: ${top.length} deal${top.length === 1 ? "" : "s"} (best ${Math.round(top[0].disc * 100)}% vs $${cand.mark})`);
    if ((i + 1) % 50 === 0) console.log(`… ${i + 1}/${cands.length} (${Math.round((Date.now() - t0) / 1000)}s, ${rows.length} deals)`);
    await sleep(PAUSE_MS);
  }
  rows.sort((a, b) => a.disc - b.disc);
  const feed = {
    _comment: "GENERATED by tools/price-engine/deals.mjs — Buy It Now listings priced below our dated SOLD mark for the exact card and grade. Derived rows only: no listing titles, sellers' names or item ids. mark = the index's own dated sold comp (PriceCharting / SportsCardsPro ungraded, or the graded ladder's 30-day PSA median); the listing is a live eBay ask. Never blended.",
    generated: new Date().toISOString(), day: today(),
    rules: { under: UNDER, floor: FLOOR, slabUnderLastSaleDays: LAST_SALE_MAX_AGE_DAYS, slabDeepNeedsGuard: DEEP_NEEDS_GUARD, slabDeepMaxMarkAgeDays: DEEP_MAX_MARK_AGE_DAYS, slabDeepLastSaleGap: DEEP_LAST_SALE_GAP, slabStaleUnder: STALE_SLAB_UNDER, slabStaleSetDrop: STALE_SET_DROP, slabStaleAllDays: STALE_SLAB_ALL_DAYS, vintageBefore: VINTAGE_BEFORE, vintageRawFloor: VINTAGE_RAW_FLOOR, vintageRawNeedsNmClaim: true, minSellerPct: MIN_SELLER_PCT, minSellerScore: MIN_SELLER_SCORE, rawPerTicker: RAW_PER_TICKER, g10PerTicker: G10_PER_TICKER, g9PerTicker: G9_PER_TICKER, keepPerCard: KEEP_PER_CARD, rawMinMark: RAW_MIN_MARK, gradedMinMark: GRADED_MIN_MARK, maxAgeDays: { raw: RAW_MAX_AGE_DAYS, graded: GRADED_MAX_AGE_DAYS, bowman: BOWMAN_MAX_AGE_DAYS } },
    counts, customId: "deals",
    affiliateTagged: lateTagged(rows), linkTag: "click-time",
    rows,
  };
  console.log(JSON.stringify({ ...counts, seconds: Math.round((Date.now() - t0) / 1000), affiliateTagged: feed.affiliateTagged }, null, 1));
  if (counts.errors > Math.max(10, cands.length * MAX_ERROR_SHARE)) { console.error(`::error::${counts.errors} of ${cands.length} candidates errored - feed NOT written; the previous feed stays live`); process.exit(1); }
  if (counts.stopped) {
    const share = cands.length ? counts.screened / cands.length : 0;
    if (share < MIN_COVERAGE_TO_WRITE) { console.error(`::error::stopped (${counts.stopped}) after ${counts.screened}/${cands.length} candidates (${Math.round(share * 100)}% < ${MIN_COVERAGE_TO_WRITE * 100}%) - feed NOT written; the previous feed stays live`); process.exit(1); }
    feed.partial = { stopped: counts.stopped, screened: counts.screened, of: cands.length };
    console.warn(`::warning::partial screen (${counts.stopped}): ${counts.screened}/${cands.length} candidates - feed written with a partial flag`);
  }
  if (DRY) { console.log("--dry: not written"); return; }
  fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
  fs.writeFileSync(path.resolve(OUT), JSON.stringify(feed, null, 1));
  console.log(`wrote ${OUT} (${rows.length} deals)`);
}

// --refilter <feed>: re-check an existing feed's slab rows against today's ladder files (held cells, the last-sale cap, the deep
// cap), and every Pokémon row against today's mark (api/_lib/deal-yardstick.js, Dec 1 2026). Offline — no eBay calls; Bowman rows pass through untouched. The next scheduled screen replaces the file anyway.
function refilter(file) {
  const feed = JSON.parse(fs.readFileSync(path.resolve(file), "utf8"));
  const keys = new Map();
  const keyOf = (tk, id) => {
    if (!keys.has(tk)) { const f = `data/cards/${String(tk).toLowerCase()}.json`; keys.set(tk, new Map(exists(f) ? (read(f).cards || []).map((c) => [c.id, String(c.key ?? c.num)]) : [])); }
    return keys.get(tk).get(id);
  };
  const dropped = [];
  feed.rows = (feed.rows || []).filter((r) => {
    if (r.kind !== "pokemon") return true;
    // raw rows (Price Truth, Dec 1 2026): the same yardstick check api/deals.js runs at serve time (api/_lib/deal-yardstick.js)
    const tkl = String(r.tk).toLowerCase(), cf = `data/cards/${tkl}.json`;
    const ywhy = yardstickCheck(r, currentMark(r, exists(cf) ? read(cf) : null, gDoc(r.tk)));
    const why = r.grade === "raw" ? ywhy : (slabCheck(r.tk, keyOf(r.tk, r.cardId), r.grade, r.total, r.mark, UNDER[r.grade] || 0.95) || ywhy);
    if (why) dropped.push({ cardId: r.cardId, grade: r.grade, total: r.total, mark: r.mark, disc: r.disc, why });
    return !why;
  });
  feed.rows = feed.rows.map((r) => ({ ...r, url: lateUrl(r.url, "deals") }));
  feed.affiliateTagged = lateTagged(feed.rows); feed.linkTag = "click-time";
  feed.counts = { ...(feed.counts || {}), deals: feed.rows.length };
  feed.refiltered = { at: new Date().toISOString(), dropped: dropped.length, by: dropped.reduce((o, d) => ((o[d.why] = (o[d.why] || 0) + 1), o), {}) };
  feed.rules = { ...(feed.rules || {}), slabUnderLastSaleDays: LAST_SALE_MAX_AGE_DAYS, slabDeepNeedsGuard: DEEP_NEEDS_GUARD, slabDeepMaxMarkAgeDays: DEEP_MAX_MARK_AGE_DAYS, slabDeepLastSaleGap: DEEP_LAST_SALE_GAP, slabStaleUnder: STALE_SLAB_UNDER, slabStaleSetDrop: STALE_SET_DROP, slabStaleAllDays: STALE_SLAB_ALL_DAYS };
  for (const d of dropped) console.log(`  drop ${d.cardId} ${d.grade} $${d.total} vs $${d.mark} (${Math.round(d.disc * 100)}%): ${d.why}`);
  console.log(`refilter: ${dropped.length} row(s) dropped, ${feed.rows.length} rows left`);
  if (!DRY) fs.writeFileSync(path.resolve(file), JSON.stringify(feed, null, 1));
}

if (args.includes("--refilter")) refilter(arg("--refilter", "data/feed/deals-latest.json"));
else main().catch((e) => { console.error(e); process.exit(1); });
