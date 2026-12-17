#!/usr/bin/env node
// build-sector-index.mjs — a SECTOR-MODEL set index (rulebook: claude/cos/sector-index-rulebook-2026-09-15.md).
// First ticker built with it: TH26 · 30th Celebration (Sep 25 2026, Mo: "do it - I approve").
//
// The model, in one line: one set is one sector; the universe is EVERY card in the set (nobody selects
// constituents); a card is in the basket when it clears the liquidity screen (>= 6 clean single-card sold
// comps in the trailing 30 days, stays until < 4); price-weighted and UNCAPPED — the index is the cost of one copy of every
// card in the basket (Mo, Oct 12 2026: the 25% single-card cap and the 5/50 group cap are retired on every ticker; an ETF can
// trim a position, a set cannot, and the cap bound only on the card each set is known for — concentration is published, not
// suppressed: top-card weight, effective holdings, an EX sub-line where the top card is 25% or more); base 100 at inception (Pokémon: at the release month since the Sep 30 2026 rebase — see baseLine()); divisor-continuous, so only prices move the level. Quarterly
// reconstitution (first Monday of Jan/Apr/Jul/Oct), announced the Monday before.
//
// DATA: PriceCharting — the set's console page for the universe (one product per slot) and each item's
// public "Ungraded" completed-sales table for the screen AND the mark (the same list answers both
// questions — rulebook §2b/§7). Listing titles are read in memory for the lot filter and NEVER stored
// (R17); only dates and prices leave the page, and only aggregates are published. Asks are never used (R20).
//
// Usage:
//   node tools/build-sector-index.mjs --ticker TH26 --init [--dry]      first build: universe → screen → basket → divisor → level 100 → page block
//   node tools/build-sector-index.mjs --ticker TH26 --mark [--dry]      twice weekly (Mon/Thu): re-read the basket's sales, append a history row, re-bake the block
//   node tools/build-sector-index.mjs --ticker TH26 --recon [--dry]     quarterly: re-run the screen on the universe, enter/exit, divisor-adjust (level unchanged)
//   node tools/build-sector-index.mjs --ticker TH26 --bake              re-bake the page block from data/indices.json only (no network)
//   node tools/build-sector-index.mjs --ticker SK03 --holo              apply the HOLO RULE (Oct 6 2026) + any CONFIG window change: holo-tier
//                                                                       slots enter as standing constituents; logged divisor adjustment, level unchanged
//   node tools/build-sector-index.mjs --ticker TH26 --rescope [--why "<reason>"]   apply CONFIG scope (exclude / basketExclude / Bowman
//                                                                       keep predicates) to the stored ticker, offline: logged divisor adjustment, level unchanged
// Add --if-mark-day to --mark to make it a no-op except on Monday/Thursday (for the nightly Action).
//
// RELEASE-WINDOW ENTRY (CoS, Oct 8 2026 — Mo: "fix it all" after BCB26 shipped without the set's five highest-priced autos).
// A quarterly-only reconstitution locks a new set's late-listing chase cards out for three months: SportsCardsPro lists a
// card's sales with a lag, redemption autos trade before the live card exists, and the Sep 25 BCB26 inception screened 16
// days after street with Hernandez / Renteria / Gomez / Asigen / Cijntje at 0–5 listed sales. So, for the first
// ENTRY_WINDOW_DAYS after a ticker's release date (c.entryWindowFrom overrides, for a cohort ticker whose latest release is
// not its first), every --mark also reads the universe cards NOT in the basket and admits any that clear the entry screen
// — a logged divisor adjustment, level unchanged, screenLog row "release window". Exits stay quarterly.
// After the window the index is back to the sector-model calendar. Index providers do the same for IPOs (fast entry).
//
// Writes: data/indices.json (the ticker's key), <page>.html between <!-- <TICKER>:START --> … <!-- <TICKER>:END -->.
// Never touches another ticker, never touches the page outside its markers. Idempotent.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { consoleCards } from "./price-engine/pc-console.mjs";
import { parsePage } from "./price-engine/sold-marks.mjs";
import { ebaySearchUrl, SACAT_TCG, SACAT_SPORTS } from "./lib/epn.mjs";
import { cardId, cardKey, assignKeys, rawNot, RAW_EXTRA, WOTC, EDITION, writeCardFile } from "./lib/card-files.mjs";
import { holoTest, hasRarity } from "./lib/holo-tier.mjs";
import { isReprintTitle, REPRINT_PAIRS, reprintFloor } from "./lib/reprint-filter.mjs";
import { holdIfUnconfirmed, tagReread } from "./lib/move-guard.mjs";
import { reconStrike } from "./lib/recon-math.mjs";
import { tagPtHold } from "./lib/pt-holds.mjs";
import { tagClassicCollection, CC_LABEL } from "./lib/classic-collection.mjs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { applyIndexLd, applyIndexAnswer } from "./lib/index-jsonld.mjs";
import { CLASS_PAGE, classTickers, readClassFile, classYear, classRows, rowKey, fold as foldName, classQuery, isFixture } from "./lib/bowman-class.mjs";
// The plain read is baked, not injected after paint (Night Crew Oct 3 2026, B29: load CLS 0.1-0.24 at 1024). Same renderer as the browser.
const PR = createRequire(import.meta.url)("../js/plain-read.js");
/* Night Crew Oct 30 2026 (P0-C): every constituent row links to its static card page, read from js/card-pages.json (written by
   tools/build-nav.js from the files on disk). No static page → the GL rows keep /card?id= and the other rows stay plain text. */
let STATIC_PAGES = null;
function staticPage(id) {
  if (STATIC_PAGES == null) { try { STATIC_PAGES = JSON.parse(fs.readFileSync(path.join(ROOT, "js/card-pages.json"), "utf8")).static || {}; } catch (e) { STATIC_PAGES = {}; } }
  return STATIC_PAGES[id] || null;
}
/* Q-021 (Build Loop, Nov 26 2026; CoS ruling on BET-20261119-1 / LEDGER O-64): on the Bowman set indices a holdings row with no
   js/card-pages.json page links to the price engine's own card page (card-<watchlist id>.html) when that file exists — matched on
   player name AND card number from data/watchlist.json, and kept to the right release (BB26 never takes a "-bcb26-" card, BCB26
   only takes those; BOW26, all releases, takes either). Those pages stay noindex,follow; nothing here touches sitemap.xml. */
let ENGINE_CARDS = null;
const foldNm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function enginePage(ticker, b) {
  if (!/^(BOW|BB|BCB)\d/.test(ticker) || !b || !b.num) return null;
  if (ENGINE_CARDS == null) { try { const w = JSON.parse(fs.readFileSync(path.join(ROOT, "data/watchlist.json"), "utf8")); ENGINE_CARDS = (w.cards || []).filter((c) => c && c.id && fs.existsSync(path.join(ROOT, `card-${c.id}.html`))); } catch (e) { ENGINE_CARDS = []; } }
  const num = String(b.num).toLowerCase(), nm = foldNm(b.name);
  const hit = ENGINE_CARDS.find((c) => {
    const bcb = /-bcb26-/.test(c.id);
    if (/^BB\d/.test(ticker) && bcb) return false;
    if (/^BCB\d/.test(ticker) && !bcb) return false;
    if (/sapphire/.test(c.id)) return false;
    const q = String(c.query || "").toLowerCase();
    return new RegExp(`(^|\\s)${num.replace(/[^a-z0-9-]/g, "")}(\\s|$)`).test(q) && foldNm(String(c.label || "").split(" — ")[0]) === nm;
  });
  return hit ? `/card-${hit.id}` : null;
}
/* the checklist tile's link options: href/label/sub from CONFIG, plus the sheet's localStorage slug and row count (data/sets) so
   js/plain-read.js clTiles() can print the reader's own "You have N of M" — read on the device, never baked (P0-E v2.1). */
function clLink(cl) {
  let slug = null, total = 0;
  if (cl.setFile) { try { const d = JSON.parse(fs.readFileSync(path.join(ROOT, `data/sets/${cl.setFile}.json`), "utf8")); slug = d.slug || cl.setFile; total = (d.groups || []).reduce((n, g) => n + (g.cards || []).length, 0); } catch (e) { console.error("checklist tile: " + e.message); } }
  return { href: cl.href, k: "Your checklist", label: cl.label, sub: cl.sub, slug, total };
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const has = (k) => args.includes(k);
let TICKER = opt("--ticker", null);
const DRY = has("--dry");
// --offline (Class Ladder test rig, Oct 24 2026): stub the console and item-page reads with deterministic fixture data so the
// class mark can be exercised without the network. Impossible in CI: it needs SIDX_OFFLINE_FIXTURE=1 AND no GITHUB_ACTIONS.
const OFFLINE = has("--offline");
if (OFFLINE && (process.env.SIDX_OFFLINE_FIXTURE !== "1" || process.env.GITHUB_ACTIONS === "true")) { console.error("--offline is a local test rig: set SIDX_OFFLINE_FIXTURE=1, never in GitHub Actions"); process.exit(2); }
// One mark day per CI run (Index Keeper, CoS weekly Oct 21 2026). classic-marks.yml calls this tool once per ticker over
// ~4.5 h from 19:30Z Mon/Thu; every call used to read the clock itself, so the tickers that started after 00:00Z saw
// Tue/Fri, --if-mark-day no-op'd them with exit 0, and the job still listed them as marked (Oct 15 run: NDC1E NR1E ND1E;
// Oct 19 run: CEL21 … ND1E — the 11 stale tickers). Inside a GitHub Actions run the first call now pins its UTC date in
// $RUNNER_TEMP and every later call in the same run + attempt reuses it. SIDX_TODAY (the late-cron guard) still wins.
function runToday() {
  const now = new Date().toISOString().slice(0, 10);
  const { GITHUB_ACTIONS, RUNNER_TEMP, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT } = process.env;
  if (GITHUB_ACTIONS !== "true" || !RUNNER_TEMP || !GITHUB_RUN_ID) return now;
  const pin = path.join(RUNNER_TEMP, `sidx-today-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT || 1}`);
  try { const d = fs.readFileSync(pin, "utf8").trim(); if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d; } catch {}
  try { fs.writeFileSync(pin, now); } catch {}
  return now;
}
const TODAY = process.env.SIDX_TODAY || runToday();
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/128 Safari/537.36";
const PAUSE = 1600;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r2 = (x) => Math.round(x * 100) / 100;
const r4 = (x) => Math.round(x * 10000) / 10000;
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const days = (d) => (Date.parse(TODAY) - Date.parse(d)) / 864e5;
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const mdy = (d) => { const p = String(d).slice(0, 10).split("-"); return `${p[1]}/${p[2]}/${p[0].slice(2)}`; };
// Sep 30 2026 (Mo: rebase every Pokémon index to its release date). A ticker with baseDate is based at its release month
// (baseRule "release") or at the first month PriceCharting's history covers the basket ("first-reliable"); months before
// inception are the labelled monthly reconstruction in .recon. Bowman joined the release-month base Oct 1 2026 (Mo: "start at
// release date"; tools/build-recon-bowman.mjs). A ticker without baseDate still prints inception wording.
const MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const baseMon = (x) => `${MONS[+x.baseDate.slice(5, 7) - 1]} ${x.baseDate.slice(0, 4)}`;
const baseKind = (x) => x.baseRule !== "release" ? "first reliable month" : String(x.releaseDate || "").slice(0, 7) === x.baseDate ? "release month" : "first month after release";
const baseLine = (x) => x.baseDate ? `100 = ${baseMon(x)} (${baseKind(x)}) · live since ${mdy(x.inception)}` : `base 100.00 · inception ${mdy(x.inception)}`;
const baseSentence = (x) => x.baseDate ? (x.baseRule === "release" ? `100 = ${baseMon(x)}, the set's ${baseKind(x)}` : `100 = ${baseMon(x)}, the first month the sold history reliably covers (the set predates it)`) + `; ${x.recon && x.recon.length ? `months before ${mdy(x.inception)} are reconstructed from monthly price history, ` : ""}live marks since ${mdy(x.inception)}.` : `Base 100.00 at ${mdy(x.inception)}.`;
const sinceLbl = (x) => x.baseDate ? (x.baseRule === "release" ? "Since release" : "Since base") : "Since inception";

// ---------------- per-ticker config (the parameters are Mo's, Sep 15 2026; do not tune) ----------------
const CONFIG = {
  TH26: {
    name: "30th Celebration Set Index",
    set: "Pokémon TCG 30th Celebration",
    page: "/pokemon-30th-anniversary-2026",
    pcSlug: "pokemon-30th-celebration",
    ebayQuery: (name, num) => `pokemon 30th celebration ${name} ${num}`,
    theme: "#f5c800",
    releaseDate: "2026-09-16",
    imgSet: "Pokemon 30th Celebration",   // photo name-search: plain "Pokemon"; NO denominator — the Classic Collection reprints keep their original numbering (Charizard 4/102), so "4/128" finds nothing
    sub: { RGB: { name: "Mew RGB trio", nums: ["R/RGB", "G/RGB", "B/RGB"], blurb: "The three secret-rare Mews (R, G, B) — the set's chase, tracked as their own line so the trio's move is never mistaken for the set's." } },
    // G20 (Pokémon KB, Oct 4 2026 — Mo: "do whatever the CoS says"; CoS: move them out of the weighted basket). The three
    // RGB Mews stay in the universe, stay marked Mon/Thu, carry the RGB sub-index line and the chase strip, but weigh 0 in
    // the basket: at ~$3,500–$4,000 each they would be most of the level. A SCOPE ruling, not a cap — it survives the Oct 12 uncap
    // (flagged to Mo that day). Honoured by --init, --recon (setWeights), --mark (weights untouched) and --bake (table, stats, plain read).
    basketExclude: ["R/RGB", "G/RGB", "B/RGB"],
    note: "Includes the Classic Collection reprints (Charizard #4, Lugia #149 …) — they are in the set on PriceCharting's listing and enter the basket the week they clear the screen; the Ultra-Premium Collection that carries them ships Nov 6. The three RGB Mews are the set's chase and are tracked as their own line below; since Oct 4 2026 they are not in the weighted basket (weight 0, still marked twice a week) — at several thousand dollars each they would be most of the index, so the level would read the Mew trio rather than the set. Product waves run through Dec 4; the index runs forward from its release-month base, so supply arriving later is a market event, never a restatement.",
  },
  // SV151 (Sep 25 2026, Mo: "SV151 index now"). Path B of claude/cos/sv151-rebuild-spec-2026-09-17.md: inception = the
  // build date, base 100, never Sep 15. The Sep 17 "authenticated Chrome wall" is gone — item pages carry the ungraded
  // completed-sales table unauthenticated (the same read TH26 has used since Sep 25). Universe = every numbered slot on
  // the set's console (207 in the Sep 17 spec); "Poster Collection #49" is a sealed product wearing a card number and is
  // skipped by title; [Prize Pack] / [Reverse Holo] / [Cosmos Holo] / retailer stamps are variants (bracket rule).
  SV151: {
    name: "Scarlet & Violet 151 Set Index",
    set: "Pokémon TCG Scarlet & Violet 151",
    page: "/scarlet-violet-151-index",
    pcSlug: "pokemon-scarlet-&-violet-151",
    ebayQuery: (name, num) => `pokemon 151 ${name} ${num}`,
    theme: "#ff5a3c",
    releaseDate: "2023-09-22",
    imgSet: "Pokemon 151", denom: 165,
    skipTitle: /poster collection/i,
    note: "151 is the original 151 Pokémon, #1–#151 in Pokédex order, and the 42 secret rares (#166–#207: illustration rares, ultra rares, special illustration rares and gold hyper rares). A three-year-old set with deep, steady liquidity — most of the 207 slots trade as singles every week, so the basket is close to the whole set from day one. Sealed product (Booster Bundle, ETB, UPC, tins) is not a card and is not in the universe.",
  },
  // ---------------- MODERN WHOLE-SET ADDS (Oct 4 2026, Mo: "add Surging Sparks and the Mega Evolution base set as indices,
  // and Delta Reign is a go"). Same model and parameters as SV151; base = the release month via tools/build-recon.mjs.
  // Photos: official scans from images.pokemontcg.io (set codes sv8 / me1 verified 200 on Oct 4 — Pikachu ex #238,
  // Mega Lucario ex #188); sealed product is not a card and is not in the universe (sealed products carry no number).
  SSP24: {
    name: "Surging Sparks Set Index",
    set: "Pokémon TCG Surging Sparks",
    page: "/surging-sparks-index",
    pcSlug: "pokemon-surging-sparks",
    ebayQuery: (name, num) => `pokemon surging sparks ${name} ${num}`,
    theme: "#f7d02c",
    releaseDate: "2024-11-08",
    imgSrc: (b) => /^\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/sv8/" + b.num + ".png" : null,
    imgSet: "Pokemon Surging Sparks", denom: 191,
    note: "Surging Sparks is the November 2024 Scarlet & Violet main set (SV8); Pikachu ex #238 is the chase. The universe is the 252 numbered slots on PriceCharting's console. Reverse holo, Prize Pack and stamped prints are separate items and are not in this index; sealed product (booster box, ETB, bundles, blisters) is not a card and is not in the universe.",
  },
  MEG25: {
    name: "Mega Evolution Set Index",
    set: "Pokémon TCG Mega Evolution",
    page: "/mega-evolution-index",
    pcSlug: "pokemon-mega-evolution",
    ebayQuery: (name, num) => `pokemon mega evolution ${name} ${num}`,
    theme: "#5b8cff",
    releaseDate: "2025-09-26",
    imgSrc: (b) => /^\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/me1/" + b.num + ".png" : null,
    imgSet: "Pokemon Mega Evolution", denom: 132,
    // two console rows are promo variants filed under a set number with no plain print of the same name: an International
    // Championship Ultra Ball (#13 is Seedot in this set) and a Prize Pack Boss's Orders (#114 is Boss's Orders: Ghetsis)
    skipTitle: /\[(International Championship|Prize Pack[^\]]*)\]/i,
    note: "Mega Evolution is the September 2025 base set of the Mega Evolution series (ME01) and the first with gold Mega Hyper Rares — Mega Lucario ex #188 and Mega Gardevoir ex #187 lead it. The universe is the 188 numbered slots on PriceCharting's console; published set sizes disagree, so this index makes no set-size claim beyond that. Reverse holo, Prize Pack and stamped prints are separate items and are not in this index; sealed product is not a card and is not in the universe.",
  },
  // DLR26 — Delta Reign, PRE (playbook Phase 2, Oct 4 2026). English release Fri 2026-11-06 (TPCi set 110, card code DLR;
  // "DR26" would collide with DR25 Destined Rivals). The page /delta-reign-index is a pre shell with the DLR26:START/END
  // markers, so `--init` needs no code change once PriceCharting lists the console (404 on Oct 4) and enough cards clear
  // the 6-in-30 screen. `status: "pre"` is informational here; data/indices.json carries the live status.
  DLR26: {
    name: "Delta Reign Set Index",
    set: "Pokémon TCG Delta Reign",
    page: "/delta-reign-index",
    pcSlug: "pokemon-delta-reign",
    status: "pre",
    ebayQuery: (name, num) => `pokemon delta reign ${name} ${num}`,
    theme: "#2fbf71",
    releaseDate: "2026-11-06",
    imgSet: "Pokemon Delta Reign",
    note: "Delta Reign is the November 2026 Mega Evolution main set (ME06, card code DLR); Mega Rayquaza ex is the chase. The universe is the numbered slots on PriceCharting's console. Reverse holo, Prize Pack and stamped prints are separate items and are not in this index; sealed product is not a card and is not in the universe.",
  },
  // ---------------- CLASSIC POKÉMON SETS (Sep 28 2026, Mo: "add at least 10+ more indices for pokemon, specifically the popular
  // sets from the past. The Pokemon Skyridge comes to mind"). Same model, same parameters, one ticker per set. The slot is the
  // BRACKETLESS print on PriceCharting's console (bracket rule above): for the WOTC sets that is the UNLIMITED print —
  // [1st Edition], [Shadowless], [1999-2000] and error/stamp variants are separate items and are not in these indices. The
  // e-Card sets' [Reverse Holo] prints drop the same way. Vintage "ungraded" is any raw copy, so the mark is a raw-condition
  // median, not a near-mint price — the note says so on every page.
  ...classicConfigs(),
  // ---------------- BOWMAN (Sep 25 2026, Mo: "BOW26 = every 1st Bowman Chrome from all 2026 Bowman releases, autos lead,
  // non-autos the sub-index; each release its own index; BOW27 next year") ----------------
  // SportsCardsPro lists May's 2026 Bowman and September's 2026 Bowman Chrome prospect autos on ONE console
  // ("2026 Bowman Chrome Prospect Autograph", 192 base slots) and their Chrome Prospects on another (BCP-1..150 = May,
  // BCP-151..250 = September). The release is told apart by the September checklist (data/sets/2026-bowman-chrome-
  // baseball.json: 104 autos, 97 flagged 1st; 100 base, 72 flagged 1st). May's cards carry no flag file yet — a May
  // CPA/BCP slot is taken as a 1st unless the player had a same-kind card in a 2025 release (Oct 1 2026 correction). Bowman Draft (December) joins BOW26 as a third source
  // the first Monday after its console appears.
  ...bowmanConfigs(),
  // ---------------- BOWMAN CLASS LADDER (Mo, Oct 23 2026: one page, /bowman-classes, the 1st Bowman Chrome Auto classes
  // 2009–2025). One ticker per data/classes/BOWyy-universe.json (the Bowman KB agent's file; data/classes/README.md is the
  // contract). The class model below (classMark) replaces --init/--recon for these tickers: a class is a closed cohort, every
  // 1st auto is a standing constituent, the base is the first LIVE mark (not the release — no release-window sold tape exists
  // for a 2009 class), and the publish gate keeps a ticker at pre-activation until the universe is complete and the top 20 rows
  // carry fresh marks. BOW26 keeps its own cohort ticker above and is only referenced by the ladder page.
  ...classConfigs(),
};

// ---------------- THE HOLO RULE (Mo, Oct 6 2026: "holos are more important than non-holos and must be in the Pokémon set-index
// baskets … fix the holos missing from Skyridge/classic baskets immediately"; tools/lib/holo-tier.mjs has the rule in full).
// Every holo-tier slot (holo, Shining, Crystal, secret / ultra / illustration rare and up, by the printed rarity in
// data/kb/pokemon-rarity.json) is a STANDING constituent: never screened out, marked on the nearest window with clean sales
// (ticker window → 90 → 180 → 365 d), labelled thin when its count is under the stay threshold. Non-holo slots keep the screen.
// `rarity` names the pokemontcg.io set ids a ticker's slots are matched against; a ticker without it has no holo tier.
const RARITY = {
  BS99: ["base1"], BS1E: ["base1"], BSSL: ["base1"], JU99: ["base2"], JU1E: ["base2"], FO99: ["base3"], FO1E: ["base3"],
  TR00: ["base5"], TR1E: ["base5"], NG00: ["neo1"], NG1E: ["neo1"], NDC01: ["neo2"], NDC1E: ["neo2"], NR01: ["neo3"], NR1E: ["neo3"],
  ND02: ["neo4"], ND1E: ["neo4"], AQ03: ["ecard2"], SK03: ["ecard3"], HF19: ["sm115", "sma"], EVS21: ["swsh7"], CEL21: ["cel25", "cel25c"],
  CZ23: ["swsh12pt5", "swsh12pt5gg"], TU19: ["sm9"], SSP24: ["sv8"], MEG25: ["me1"], SV151: ["sv3pt5"],
};
// The WOTC-era Unlimited sets screen and mark on 90 days from Oct 6 2026 (Mo, in chat on the Skyridge holos: "went with the
// 90-day screen") — the window their 1st Edition / Shadowless siblings have used since Sep 30: raw vintage trades a few times a
// month, and one family should read one window. Applied to a live ticker by `--holo` as a logged, level-neutral change.
const CLASSIC_90 = ["BS99", "JU99", "FO99", "TR00", "NG00", "NDC01", "NR01", "ND02", "AQ03", "SK03"];
for (const [tk, ids] of Object.entries(RARITY)) if (CONFIG[tk]) CONFIG[tk].rarity = ids;
for (const tk of CLASSIC_90) if (CONFIG[tk]) CONFIG[tk].screen = { ...(CONFIG[tk].screen || {}), window: 90 };
const holoOf = (c) => (c.rarity && hasRarity(c.rarity)) ? holoTest(c.rarity) : () => false;
// CEL21: a promo is a jumbo (oversized) card or a row numbered outside the set's 1–25 / Classic Collection numbering (SWSH…, BW…)
const celPromo = (u) => /jumbo/.test(String(u.path)) || !/^\d+$/.test(String(u.num));
// ---- Bowman helpers (release split + 1st flags from the September checklist) ----
function classicConfigs() {
  const W = "Unlimited print only: 1st Edition, Shadowless and stamped or error variants are separate PriceCharting items and are not in this index. Raw vintage sells a few times a month, so this index screens and marks on 90 days of sales (enter at 6, stay at 4), the same window as its 1st Edition sibling. A vintage raw copy can be any condition, so the mark is the median raw sale, not a near-mint price.";
  const E = "Reverse holo prints are separate items and are not in this index. Raw e-Card singles sell a few times a month, so this index screens and marks on 90 days of sales (enter at 6, stay at 4). A raw copy can be any condition, so the mark is the median raw sale, not a near-mint price.";
  const M = "Reverse holo, Prize Pack and stamped prints are separate items and are not in this index.";
  const mk = (tk, o) => [tk, { imgSub: "pokemon", classic: true, imgNot: "-celebrations -25th -reprint -japanese", ...o, ebayQuery: (name, num) => `pokemon ${o.q} ${name} ${num}` }];
  // ---- universe exclusions (Pokémon KB fix list G12/G15, Oct 4 2026 — Mo: "do whatever the CoS says"). A rule matches a
  // console row by num and/or a name/path pattern; the row never enters the universe (--init), is skipped by --recon, and
  // --rescope/--mark drop it from stored data as a logged divisor adjustment (level unchanged). `label` is printed on the
  // page's method note so the exclusion is named, never a silent count.
  const MACHAMP_BSSL = { num: "8", name: /^Machamp$/, label: "Machamp #8 — the only shadowless Machamp carries the 1st Edition stamp (Machamp came only in the 2-Player Starter, always stamped), so it is a 1st Edition card and is priced in BS1E" };
  const NR_DHE = { path: /double-holo-error/, label: "the “Double Holo Error” rows (Celebi #3, Crobat #4, Ho-Oh #7, Houndoom #8, Misdreavus #11, Shining Gyarados #65, Shining Magikarp #66) — misprint variants PriceCharting lists as separate items, not set slots" };
  const NR_DHE_1E = { path: /double-holo-error/, label: "the five 1st Edition “Double Holo Error” rows (Celebi #3, Ho-Oh #7, Houndoom #8, Shining Gyarados #65, Shining Magikarp #66) — misprint variants PriceCharting lists as separate items, not set slots" };
  const MACHAMP_BS99 = { num: "8", name: /^Machamp$/, label: "Machamp #8 — no unstamped Unlimited Machamp was released (it came only in the 2-Player Starter, with the 1st Edition stamp); the only Machamp row on PriceCharting's Unlimited listing is the separate “1999-2000” print, so this index holds 101 cards" };
  return Object.fromEntries([
    mk("BS99", { exclude: [MACHAMP_BS99], imgSrc: (b) => /^[H]?\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/base1/" + b.num + ".png" : null, name: "Base Set Index", set: "Pokémon TCG Base Set (Unlimited)", page: "/pokemon-base-set-index", pcSlug: "pokemon-base-set", q: "base set unlimited", theme: "#e8b93a", releaseDate: "1999-01-09", imgSet: "Pokemon Base Set", denom: 102, note: "The first English set (1999): Charizard, Blastoise and Venusaur lead a 102-card set. " + W }),
    mk("JU99", { exclude: [{ num: "63", name: /line error/i, label: "the “Venonat 1st Edition Line Error” row — an error variant, not a set slot (Venonat #63 itself is in)" }], imgSrc: (b) => /^[H]?\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/base2/" + b.num + ".png" : null, name: "Jungle Set Index", set: "Pokémon TCG Jungle (Unlimited)", page: "/pokemon-jungle-index", pcSlug: "pokemon-jungle", q: "jungle unlimited", theme: "#4caf50", releaseDate: "1999-06-16", imgSet: "Pokemon Jungle", denom: 64, note: "The second English set (1999), 64 cards; the holo Eeveelutions and Snorlax are the chase. " + W }),
    mk("FO99", { imgSrc: (b) => /^[H]?\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/base3/" + b.num + ".png" : null, name: "Fossil Set Index", set: "Pokémon TCG Fossil (Unlimited)", page: "/pokemon-fossil-index", pcSlug: "pokemon-fossil", q: "fossil unlimited", theme: "#b0a089", releaseDate: "1999-10-10", imgSet: "Pokemon Fossil", denom: 62, note: "The third English set (1999), 62 cards; Gengar, Dragonite and the legendary birds lead it. " + W }),
    mk("TR00", { imgSrc: (b) => /^[H]?\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/base5/" + b.num + ".png" : null, name: "Team Rocket Set Index", set: "Pokémon TCG Team Rocket (Unlimited)", page: "/team-rocket-index", pcSlug: "pokemon-team-rocket", q: "team rocket unlimited", theme: "#d23c3c", releaseDate: "2000-04-24", imgSet: "Pokemon Team Rocket", denom: 82, note: "The 2000 Dark Pokémon set; Dark Charizard, Dark Blastoise and the secret Dark Raichu #83 lead it. " + W }),
    mk("NG00", { exclude: [{ num: "159", name: /^Aligates$/, label: "the “Aligates #159” row — not a Neo Genesis card (the set has 111)" }], imgSrc: (b) => /^[H]?\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/neo1/" + b.num + ".png" : null, name: "Neo Genesis Set Index", set: "Pokémon TCG Neo Genesis (Unlimited)", page: "/neo-genesis-index", pcSlug: "pokemon-neo-genesis", q: "neo genesis unlimited", theme: "#f0a830", releaseDate: "2000-12-16", imgSet: "Pokemon Neo Genesis", denom: 111, note: "The first Neo set (2000), 111 cards; Lugia is the chase, with the two Typhlosion prints and Pichu behind it. " + W }),
    // ---- NEO DISCOVERY + NEO REVELATION (Oct 4 2026, Mo: "add both. Do it please."). Same recipe as NG00/ND02: Unlimited =
    // the bracketless print; the [1st Edition] pair is in the edition array below. Release dates per Bulbapedia (fetched Oct 4:
    // Discovery "English: June 1, 2001", 75 cards; Revelation "English: September 21, 2001", 66 cards incl. the two Shining
    // secrets). NDC = Neo DisCovery: "ND" is Neo Destiny's (ND02/ND1E). The console's "Double Holo Error" rows are misprint
    // variants (bracketed, so the bracket rule already drops them); the exclude rule names them on the page.
    mk("NDC01", { imgSrc: (b) => /^[H]?\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/neo2/" + b.num + ".png" : null, name: "Neo Discovery Set Index", set: "Pokémon TCG Neo Discovery (Unlimited)", page: "/neo-discovery-index", pcSlug: "pokemon-neo-discovery", q: "neo discovery unlimited", theme: "#c86bb0", releaseDate: "2001-06-01", imgSet: "Pokemon Neo Discovery", denom: 75, note: "The second Neo set (June 2001), 75 cards; the holo Espeon #1 and Umbreon #13 are the chase. " + W }),
    mk("NR01", { exclude: [NR_DHE], imgSrc: (b) => /^[H]?\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/neo3/" + b.num + ".png" : null, name: "Neo Revelation Set Index", set: "Pokémon TCG Neo Revelation (Unlimited)", page: "/neo-revelation-index", pcSlug: "pokemon-neo-revelation", q: "neo revelation unlimited", theme: "#2bb3a3", releaseDate: "2001-09-21", imgSet: "Pokemon Neo Revelation", denom: 64, note: "The third Neo set (September 2001): 64 cards plus two secret rares, Shining Gyarados #65 and Shining Magikarp #66 — the first Shining Pokémon. Holos include Ho-Oh, Celebi and the legendary beasts. " + W }),
    // ---- WOTC EDITION INDICES (Sep 30 2026, Mo: "1st edition and shadowless … make a respective index for those two with their
    // specific cards"). Same set, different print = a different collectible. Universe = the console's "[1st Edition]" (or
    // "[Shadowless]") items only; Base Set 1st Edition copies are also shadowless by print, and PriceCharting lists them as
    // [1st Edition] — the Shadowless index is the NON-1st shadowless print. Screen: 6 clean raw sales in 90 days to enter, 4 to
    // stay, 90-day median mark (Mo's choice: the 30-day screen would leave Base 1st Ed with 22 commons and no holos).
    ...[["BS1E", "pokemon-base-set", "Base Set", "base1", 102, "1999-01-09", "#c0392b", "/pokemon-base-set-1st-edition-index", "The 1999 Base Set 1st Edition print — the black \"Edition 1\" stamp, shadowless frame, the first Charizard. "],
        ["JU1E", "pokemon-jungle", "Jungle", "base2", 64, "1999-06-16", "#2e7d32", "/pokemon-jungle-1st-edition-index", "The 1999 Jungle 1st Edition print (stamped). "],
        ["FO1E", "pokemon-fossil", "Fossil", "base3", 62, "1999-10-10", "#8d7b5f", "/pokemon-fossil-1st-edition-index", "The 1999 Fossil 1st Edition print (stamped). "],
        ["TR1E", "pokemon-team-rocket", "Team Rocket", "base5", 82, "2000-04-24", "#a32020", "/team-rocket-1st-edition-index", "The 2000 Team Rocket 1st Edition print (stamped). "],
        ["NG1E", "pokemon-neo-genesis", "Neo Genesis", "neo1", 111, "2000-12-16", "#c98a1c", "/neo-genesis-1st-edition-index", "The 2000 Neo Genesis 1st Edition print (stamped). "],
        ["NDC1E", "pokemon-neo-discovery", "Neo Discovery", "neo2", 75, "2001-06-01", "#9a4d86", "/neo-discovery-1st-edition-index", "The 2001 Neo Discovery 1st Edition print (stamped); the holo Espeon #1 and Umbreon #13 are its chase. "],
        ["NR1E", "pokemon-neo-revelation", "Neo Revelation", "neo3", 64, "2001-09-21", "#1f8a7d", "/neo-revelation-1st-edition-index", "The 2001 Neo Revelation 1st Edition print (stamped); Shining Gyarados #65 and Shining Magikarp #66, the first Shining Pokémon, are its secret rares. ", { exclude: [NR_DHE_1E] }],
        ["ND1E", "pokemon-neo-destiny", "Neo Destiny", "neo4", 105, "2002-02-28", "#4b3fa8", "/neo-destiny-1st-edition-index", "The 2002 Neo Destiny 1st Edition print (stamped); the eight Shining Pokémon (#106–#113) are its chase and standing constituents under the holo rule — several sell only a few times a quarter raw, so their marks are flagged thin and dated. "],
    ].map(([tk, slug, set, img, denom, rel, theme, page, note, extra]) => [tk, { ...(extra || {}), imgSub: "pokemon", classic: true, imgNot: "-celebrations -25th -reprint -japanese",
      imgSrc: (b) => /^[H]?\d+$/.test(String(b.num)) ? `https://images.pokemontcg.io/${img}/${b.num}.png` : null,
      name: `${set} 1st Edition Index`, set: `Pokémon TCG ${set} (1st Edition)`, page, pcSlug: slug,
      sources: [{ slug, keep: (title) => /\[1st Edition\]/.test(title) }],
      screen: { window: 90 }, theme, releaseDate: rel, imgSet: `Pokemon ${set} 1st Edition`, denom,
      ebayQuery: (name, num) => `pokemon ${set.toLowerCase()} 1st edition ${name} ${num}`,
      note: note + "1st Edition print only: Unlimited, Shadowless and stamped promos are separate items with their own indices. Raw 1st Edition holos sell a few times a month, so this index screens and marks on 90 days of sales (enter at 6, stay at 4). A raw copy can be any condition, so the mark is the median raw sale, not a near-mint price." }]),
    ["BSSL", { exclude: [MACHAMP_BSSL], imgSub: "pokemon", classic: true, imgNot: "-celebrations -25th -reprint -japanese",
      imgSrc: (b) => /^[H]?\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/base1/" + b.num + ".png" : null,
      name: "Base Set Shadowless Index", set: "Pokémon TCG Base Set (Shadowless)", page: "/pokemon-base-set-shadowless-index", pcSlug: "pokemon-base-set",
      sources: [{ slug: "pokemon-base-set", keep: (title) => /\[Shadowless\]/.test(title) }],
      screen: { window: 90 }, theme: "#7f8c8d", releaseDate: "1999-01-09", imgSet: "Pokemon Base Set Shadowless", denom: 102,
      ebayQuery: (name, num) => `pokemon base set shadowless ${name} ${num}`,
      note: "The early-1999 Base Set print without the drop shadow on the art box and without the 1st Edition stamp. Shadowless print only: 1st Edition (also shadowless, stamped) and Unlimited are separate items with their own indices. Screens and marks on 90 days of raw sales (enter at 6, stay at 4). A raw copy can be any condition, so the mark is the median raw sale, not a near-mint price." }],
    mk("ND02", { exclude: [{ name: /lumineux/i, label: "the French-language “Dracolosse Lumineux” row — not an English Neo Destiny card" }], imgSrc: (b) => /^[H]?\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/neo4/" + b.num + ".png" : null, name: "Neo Destiny Set Index", set: "Pokémon TCG Neo Destiny (Unlimited)", page: "/neo-destiny-index", pcSlug: "pokemon-neo-destiny", q: "neo destiny unlimited", theme: "#6a5acd", releaseDate: "2002-02-28", imgSet: "Pokemon Neo Destiny", denom: 105, note: "The last Neo set (2002); the Shining Pokémon (#106–#113, Shining Charizard first) are the chase. " + W }),
    mk("AQ03", { exclude: [{ path: /-box-topper-/, label: "the four box toppers (Entei, Espeon, Scizor, Suicune) — oversized promos sold with the box, not set slots" }, { path: /-reverse-holo-/, label: "two reverse-holo rows (Drowzee #74, Mr. Mime #95) — reverse holos are separate items" }], imgSrc: (b) => /^[H]?\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/ecard2/" + b.num + ".png" : null, name: "Aquapolis Set Index", set: "Pokémon TCG Aquapolis", page: "/aquapolis-index", pcSlug: "pokemon-aquapolis", q: "aquapolis", theme: "#2fa4d8", releaseDate: "2003-01-15", imgSet: "Pokemon Aquapolis", denom: 147, note: "An e-Card set (2003); the Crystal Lugia #149 leads, with Crystal Nidoking #150 and the 32 H-numbered holos behind it — all standing constituents under the holo rule. " + E }),
    mk("SK03", { exclude: [{ path: /-box-topper-/, label: "the four box toppers (Charizard, Crobat, Ho-Oh, Kabutops) — oversized promos sold with the box, not set slots" }], imgSrc: (b) => /^[H]?\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/ecard3/" + b.num + ".png" : null, name: "Skyridge Set Index", set: "Pokémon TCG Skyridge", page: "/skyridge-index", pcSlug: "pokemon-skyridge", q: "skyridge", theme: "#8fb6e8", releaseDate: "2003-05-12", imgSet: "Pokemon Skyridge", denom: 144, note: "The last WOTC set (2003). The 32 H-numbered holos and the six Crystal cards (#145–#150: Celebi, Charizard, Crobat, Golem, Ho-Oh, Kabutops) are the set's value and are standing constituents under the holo rule; a card that sells too rarely for the 90-day screen is marked on a wider window and flagged thin and dated in its row. " + E }),
    mk("HF19", { exclude: [{ num: "157a", name: /^Metagross GX$/, label: "“Metagross GX #157a” — not a Hidden Fates card (68 main + the secret + SV1–SV94 = 163)" }], imgSrc: (b) => /^SV\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/sma/" + b.num + ".png" : /^\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/sm115/" + b.num + ".png" : null, name: "Hidden Fates Set Index", set: "Pokémon TCG Hidden Fates", page: "/hidden-fates-index", pcSlug: "pokemon-hidden-fates", q: "hidden fates", theme: "#e0503c", releaseDate: "2019-08-23", imgSet: "Pokemon Hidden Fates", denom: 68, note: "The 2019 special set with the Shiny Vault (SV1–SV94); Charizard-GX SV49 is the chase. " + M }),
    mk("EVS21", { exclude: [{ num: "16", path: /\/eldgoss-holo-16$/, label: "the “Eldgoss” #16 row — a duplicate of Eldegoss #16, which is in" }], imgSrc: (b) => /^[H]?\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/swsh7/" + b.num + ".png" : null, name: "Evolving Skies Set Index", set: "Pokémon TCG Evolving Skies", page: "/evolving-skies-index", pcSlug: "pokemon-evolving-skies", q: "evolving skies", theme: "#3c7fd8", releaseDate: "2021-08-27", imgSet: "Pokemon Evolving Skies", denom: 203, note: "The 2021 Eeveelution set; Umbreon VMAX alt art #215 (\"Moonbreon\") is the chase, with Rayquaza VMAX alt #218. " + M }),
    // G19 (Pokémon KB, Oct 4 2026 — Mo: "do whatever the CoS says"; CoS option (a)): the promos stay, the title says so. The set
    // is 50 cards (25 main + 25 Classic Collection); PriceCharting files the Celebrations-era promos (SWSH Black Star and the
    // oversized jumbo cards) on the same console, and they were a third of basket value under a "92 cards of Celebrations" label.
    mk("CEL21", { syncLabels: true, imgNot: "-japanese", name: "Celebrations + 25th Promos Index", set: "Pokémon TCG Celebrations (set + 25th-anniversary promos)", page: "/celebrations-index", pcSlug: "pokemon-celebrations", q: "celebrations", theme: "#d4af37", releaseDate: "2021-10-08", imgSet: "Pokemon Celebrations",
      countLine: (x) => { const p = x.universe.filter(celPromo).length; return `All ${x.universe.length} cards of the 50-card Celebrations set plus ${p} anniversary promos`; },
      note: (x) => {
        const pr = x.universe.filter(celPromo), jumbo = pr.filter((u) => /jumbo/.test(u.path)).length, bv = basketValue(x.basket), pv = basketValue(x.basket.filter(celPromo));
        return `The 25th-anniversary set (2021) is 50 cards: 25 main cards and 25 Classic Collection reprints (which keep their original numbers, so Charizard is #4). This index also holds the ${pr.length} Celebrations-era promos PriceCharting files with the set — ${pr.length - jumbo} SWSH Black Star promos and ${jumbo} oversized jumbo cards from the Celebrations collections. They are not set cards, but they came in the Celebrations products and collectors file them with the set; ${x.basket.filter(celPromo).length} of them trade often enough to be in the basket, and they are ${bv ? Math.round((pv / bv) * 100) : 0}% of basket value. ` + M;
      } }),
    mk("CZ23", { exclude: [{ path: /-tin-none$/, label: "the two tin rows (Galarian Moltres, Galarian Zapdos) — sealed products, not cards" }], imgSrc: (b) => /^GG\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/swsh12pt5gg/" + b.num + ".png" : /^\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/swsh12pt5/" + b.num + ".png" : null, name: "Crown Zenith Set Index", set: "Pokémon TCG Crown Zenith", page: "/crown-zenith-index", pcSlug: "pokemon-crown-zenith", q: "crown zenith", theme: "#c9a227", releaseDate: "2023-01-20", imgSet: "Pokemon Crown Zenith", denom: 159, note: "The 2023 special set with the Galarian Gallery (GG01–GG70); the Giratina, Mewtwo and Arceus VSTAR gallery cards lead it. " + M }),
    // TU19 — Team Up (Oct 4 2026, Coverage Scout #7 "best set index"; CoS build E, Mo: "resolve the issues as you see fit").
    // Bulbapedia (fetched Oct 4): English release February 1, 2019; 196 cards (181 + 15 secret rares; card text reads "/181").
    // PriceCharting console pokemon-team-up: 197 numbered slots — the extra is "Pokemon Communication #152b", a second item
    // filed under #152; excluded and named. Photos: pokemontcg.io sm9 (Latias & Latios GX #170 and #196 verified 200, Oct 4).
    // TAG TEAM cards: listing titles say "Tag Team", so this ticker's eBay searches never drop the word "tag" (TAG_TEAM in
    // tools/lib/card-files.mjs + js/grade-links.js); TAG slabs are found by "TAG 10" only.
    mk("TU19", { exclude: [{ num: "152b", label: "the “Pokemon Communication #152b” row — a second PriceCharting item filed under #152; Pokémon Communication #152 itself is in" }], universeCount: 196, universeCountWhy: "Team Up's 196 English cards (181 + 15 secret rares, Bulbapedia)", imgSrc: (b) => /^\d+$/.test(String(b.num)) ? "https://images.pokemontcg.io/sm9/" + b.num + ".png" : null, name: "Team Up Set Index", set: "Pokémon TCG Team Up", page: "/team-up-index", pcSlug: "pokemon-team-up", q: "team up", theme: "#e0607e", releaseDate: "2019-02-01", imgSet: "Pokemon Team Up", denom: 181, note: "The February 2019 Sun & Moon set (SM9) that introduced TAG TEAM GX cards: 181 cards plus 15 secret rares (196). The full-art TAG TEAM GX cards lead it, Latias & Latios GX #170 first. " + M }),
  ]);
}
function bowmanConfigs() {
  // iw-2026-09-30-2 (accent fold, Mo's go Oct 4 2026): the checklist spells players with diacritics (Sean Paul Liñan, Yadier
  // Muñoz, Luis Peña) and SportsCardsPro's console without them (Linan, Munoz, Pena), so an exact-case match missed them and
  // two September 1st autos sat in May's BB26. Names are compared case- and accent-folded on both sides.
  const fold = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  let sep = { autos: new Map(), base: new Map(), firstAutos: null };
  try {
    const set = JSON.parse(fs.readFileSync(path.join(ROOT, "data/sets/2026-bowman-chrome-baseball.json"), "utf8"));
    for (const g of set.groups || []) for (const cd of g.cards || []) (g.key === "cpa" ? sep.autos : sep.base).set(fold(cd.player), !!cd.first);
    sep.firstAutos = (set.groups || []).filter((g) => g.key === "cpa").reduce((n, g) => n + (g.cards || []).filter((cd) => cd.first).length, 0);
  } catch (e) { console.error("bowman: September checklist unreadable — " + e.message); }
  const bcpNum = (num) => parseInt(String(num).replace(/^BCP-/i, ""), 10);
  const isSepAuto = (name) => sep.autos.has(fold(name));
  const sepFirstAuto = (name) => sep.autos.get(fold(name)) === true;
  const sepFirstBase = (name) => sep.base.get(fold(name)) === true;
  const AUTOS = "baseball-cards-2026-bowman-chrome-prospect-autograph", BASE = "baseball-cards-2026-bowman-chrome-prospect";
  const autoSlot = (t) => /#CPA-/i.test(t), baseSlot = (t) => /#BCP-/i.test(t);
  // Oct 1 2026 (Bowman KB + Mo: "fix everything that contradicts"): May's 2026 Bowman has no 1st-flag file, and the old
  // "every May CPA/BCP slot is a 1st" assumption was wrong — 11 of the May autos (CI: "87 signers, 76 of these 1st Bowman
  // autographs") and 39 May BCP cards are RETURNING players who already had that kind of Bowman card in a 2025 release.
  // A May slot is a 1st only if the player has no same-kind card in the 2025 sets in data/sets (players whose prior card is
  // older than 2025 are not caught here — KB GAPS G5).
  const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z ]/g, "").replace(/ jr$/, "").trim();
  const prior = { auto: new Set(), base: new Set() };
  for (const f of ["bowman-baseball-2025.json", "bowman-chrome-baseball-2025.json", "bowman-draft-baseball-2025.json"]) {
    try { const d = JSON.parse(fs.readFileSync(path.join(ROOT, "data/sets", f), "utf8"));
      for (const g of d.groups || []) { const t = (g.key || "") + " " + (g.title || g.name || ""); if (/^base set$/i.test(g.title || g.name || "")) continue;
        for (const cd of g.cards || []) (/auto|cpa/i.test(t) ? prior.auto : prior.base).add(norm(cd.player)); } }
    catch (e) { console.error("bowman: 2025 prior set unreadable — " + f + " " + e.message); }
  }
  // Oct 2 2026 (desk, iw-2026-10-02-1): returning May autos whose prior auto predates the 2025 sets above, each sourced.
  // George Lombard Jr. — 1st Bowman Chrome is 2024 Bowman BCP-79; CPA in 2024 Bowman (#CPA-GLO).
  for (const n of ["George Lombard Jr."]) prior.auto.add(norm(n));
  // Nov 9 2026 (Price Truth Desk, Bowman KB GAPS G67 🔴): returning May BASE cards whose prior Bowman Chrome card predates the
  // 2025 sets above, each sourced. Josue De Paula — 1st Bowman Chrome is 2023 Bowman Chrome Prospects BCP-111 (Dodgers)
  // [sportscardinvestor.com "2023 Bowman Chrome Prospects 1st BCP-111"; monmouthcards.com BCP-111 listing], so 2026 Bowman
  // BCP-83 carries no 1st logo and is not a 1st Bowman Chrome (base) card. Applied offline by --rescope (sub-line aware).
  for (const n of ["Josue De Paula"]) prior.base.add(norm(n));
  // Dec 5 2026 (Price Truth, Bowman KB GAPS G63; removed from BB26/BOW26 by tools/universe-edit.mjs the same day): Max Clark's
  // 1st Bowman auto is 2023 Bowman Draft CDA-MC (BOW23), so 2026 CPA-MC is a returning auto. CPA-EHO is the only Mega-Box-only
  // code among the 59 Sep Mega prospect autos (Holliday's 1st auto is May CPA-EH), a later card that shares the auto console.
  for (const n of ["Max Clark"]) prior.auto.add(norm(n));
  const MEGA_ONLY = new Set(["CPA-EHO"]);
  const may = { auto: (name, num) => !MEGA_ONLY.has(String(num).toUpperCase()) && !isSepAuto(name) && !prior.auto.has(norm(name)), base: (name, num) => bcpNum(num) <= 150 && !prior.base.has(norm(name)) };
  const sept = { auto: (name, num) => isSepAuto(name) && sepFirstAuto(name), base: (name, num) => bcpNum(num) > 150 && sepFirstBase(name) };
  const common = {
    cat: "baseball", imgSub: "1ST BOWMAN", sacat: SACAT_SPORTS,
    offlineKeep: true,   // the sources[].keep predicates read (title, name, num) only, so --rescope can re-apply them to stored rows without a console read
    ebayQuery: (name, num) => `2026 bowman chrome ${name} ${/^CPA/i.test(num) ? "auto" : ""} ${num}`.replace(/\s+/g, " "),
    imgKey: (b) => `${b.name} 2026 Bowman Chrome ${/^CPA/i.test(b.num) ? "Auto" : ""} ${b.num}`.replace(/\s+/g, " "),
    theme: "#00ccf5", releaseDate: "2026-05-13",
    kind: "1st Bowman Chrome Auto", kindPlural: "1st Bowman Chrome Autos",
    // iw-2026-09-29-5 (weekly Sep 30): the method note names what the reader actually reads for these cards — the
    // SportsCardsPro/PriceCharting item page lists dated eBay sales only (no TCGplayer rows for sports cards), 30 at most.
    srcNote: "the dated ungraded eBay sales SportsCardsPro/PriceCharting lists for each card (eBay only — no TCGplayer rows for sports cards)",
    rowCap: 30, rowCapNote: ", so an n30 of 29–30 means at least that many",
  };
  return {
    BB26: { ...common, name: "2026 Bowman 1st Auto Index", set: "2026 Bowman", page: "/bowman-2026-index",
      sources: [{ slug: AUTOS, keep: (t, name, num) => autoSlot(t) && may.auto(name, num) }],
      subUniverse: { key: "BASE", name: "1st Bowman Chrome (base)", blurb: "the same release's 1st Bowman Chrome base cards, price-weighted, uncapped — the non-auto line under the autos", sources: [{ slug: BASE, keep: (t, name, num) => baseSlot(t) && may.base(name, num) }] },
      note: "May's 2026 Bowman: the flagship whose on-card Chrome Prospect Autograph insert (#CPA-) is where the class's 1st Bowman Chrome Autos live — Holliday, Fischer, Kim and the rest of the Bangers board are all here. Paper prospect cards (BP-) are left out on purpose: the chase is Chrome. The Bangers board ranks five of these on the 30-day median of dated sales and makes calls; this index prices every one that trades and makes none." },
    BCB26: { ...common, name: "2026 Bowman Chrome 1st Auto Index", set: "2026 Bowman Chrome", page: "/bowman-chrome-2026-index", releaseDate: "2026-09-09",
      // assert (iw-2026-09-30-2): the universe is exactly the checklist's first-flagged Chrome Prospect Autographs (97 of 104)
      universeCount: sep.firstAutos, universeCountWhy: "the September checklist's first-flagged CPAs (data/sets/2026-bowman-chrome-baseball.json)",
      sources: [{ slug: AUTOS, keep: (t, name, num) => autoSlot(t) && sept.auto(name, num) }],
      subUniverse: { key: "BASE", name: "1st Bowman Chrome (base)", blurb: "September's 1st Bowman Chrome base cards (returning cards left out), price-weighted, uncapped", sources: [{ slug: BASE, keep: (t, name, num) => baseSlot(t) && sept.base(name, num) }] },
      note: "September's 2026 Bowman Chrome: only the autos our Sep 9 per-card audit tags as a player's first Bowman autograph are in (97 of 104; no published checklist marks 1sts on auto lines); returning autos (Kilby, Quintero, F. Arias, J. Gonzalez, Parker, Doyle, Peña) had their 1st Bowman autos in 2025 products and are excluded here, not double-counted. Release-week supply is heavy, so the first quarter of marks reads the drawdown every Bowman product prints before the class sorts itself.",
      // P0-E (Oct 23 2026): the set's checklist worksheet (tools/build-checklist-page.mjs) — a third tile in the tiles row links to it
      // v2.1 (Oct 24): setFile → the tile carries the sheet's slug + row count so the device can show "You have N of M" (plain-read clTiles)
      checklist: { href: "/bowman-chrome-2026-checklist", setFile: "2026-bowman-chrome-baseball", label: "Checklist: track what you have", sub: "Tick your cards, see an estimated value" } },
    BOW26: { ...common, name: "2026 1st Bowman Chrome Auto Index", set: "2026 Bowman and Bowman Chrome", page: "/bowman-1st-chrome-index",
      entryWindowFrom: "2026-09-09",   // release-window entry runs from the cohort's LATEST release (Chrome, Sep 9); move to Draft's street date when BD26 joins
      sources: [{ slug: AUTOS, keep: (t, name, num) => autoSlot(t) && (may.auto(name, num) || sept.auto(name, num)) }],
      subUniverse: { key: "BASE", name: "1st Bowman Chrome (base), all releases", blurb: "the 2026 1st Bowman Chrome base cards that clear the screen, price-weighted, uncapped", sources: [{ slug: BASE, keep: (t, name, num) => baseSlot(t) && (may.base(name, num) || sept.base(name, num)) }] },
      note: "The year cohort: every 1st Bowman Chrome Auto issued across the 2026 Bowman releases — May's Bowman and September's Bowman Chrome now, Bowman Draft (Dec–Jan) when its console lists (it enters the first Monday after street, a logged divisor adjustment, level unchanged). BB26 and BCB26 are the same cards by release. Bowman is a spec market held for years; the cohort line is the position, the release line is the entry. BOW27 starts with May 2027." },
  };
}

function classConfigs() {
  const out = {};
  for (const tk of classTickers(ROOT)) {
    let u; try { u = readClassFile(ROOT, tk); } catch (e) { console.error(`class ${tk}: universe file unreadable — ${e.message}`); continue; }
    if (u.ticker && u.ticker !== tk) { console.error(`class ${tk}: file says ticker ${u.ticker} — skipped`); continue; }
    const year = classYear(tk, u);
    const products = (u.products || []).filter((p) => p && p.name).slice().sort((a, b) => String(a.release || "").localeCompare(String(b.release || "")));
    out[tk] = {
      classTicker: true, fixture: isFixture(u), year, products,
      name: `${year} 1st Bowman Chrome Auto Class`, set: `${year} Bowman, all releases`, page: CLASS_PAGE,
      cat: "baseball", imgSub: "1ST BOWMAN", sacat: SACAT_SPORTS, theme: "#00ccf5",
      releaseDate: products[0] && products[0].release ? products[0].release : null,
      kind: "1st Bowman Chrome Auto", kindPlural: "1st Bowman Chrome Autos",
      // the 90-day window of the WOTC edition tickers (Mo, Sep 30 2026): a 2009 auto trades a few times a quarter, not a month
      screen: { window: 90 },
      ebayQuery: (name, num, product) => classQuery(product || `${year} Bowman`, name, num),
      srcNote: "the dated ungraded eBay sales SportsCardsPro/PriceCharting lists for each card (eBay only — no TCGplayer rows for sports cards)",
      rowCap: 30,
    };
  }
  return out;
}

const BASE_SCREEN = { enter: 6, stay: 4, window: 30 };
const ENTRY_WINDOW_DAYS = 90;   // release-window entry (Oct 8 2026): weekly entries for 90 days after release, then quarterly
// days left in a ticker's release window, or 0 when closed / no release date (c.entryWindowDays / c.entryWindowFrom override)
function entryWindowLeft(c) {
  const from = c.entryWindowFrom || c.releaseDate; if (!from) return 0;
  const left = (c.entryWindowDays == null ? ENTRY_WINDOW_DAYS : c.entryWindowDays) - days(from);
  return left > 0 ? Math.ceil(left) : 0;
}
// R10 Am. (durations decay, dates don't; Night Crew Nov 18, desk route 11-16 / O-15): the page prints the day the window
// closes, not a count of days left that is wrong the morning after the bake. Same arithmetic as entryWindowLeft.
function rwClose(c) {
  const from = c.entryWindowFrom || c.releaseDate; if (!from) return "";
  const d = new Date(Date.parse(from) + (c.entryWindowDays == null ? ENTRY_WINDOW_DAYS : c.entryWindowDays) * 864e5);
  return `${MONS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}
// per-ticker override (Sep 30 2026, Mo chose the 90-day window for the WOTC 1st Edition / Shadowless indices: raw 1st Ed holos sell 2–5×/month)
let SCREEN = BASE_SCREEN;
// Oct 12 2026 (Mo: "Change the cap now"): NO caps. The 25% single-card cap (Sep 15) and the 5/50 group cap (Sep 25) are retired;
// weights are 1 for every basket row except basketExclude rows (0). tools/uncap-indices.mjs applied the switch to every stored ticker.
const UNCAP_RULE = "uncapped — price-weighted: the index is the cost of one copy of every card in the basket, indexed to 100 at the base month; weights are price ÷ basket value and move with prices; no cap, no rebalance — membership changes only, through the divisor (Mo, Oct 12 2026)";
const EX_AT = 0.25;   // a sector ticker whose top weighted card is at or above this share carries an EX sub-line (the set without that card)

// titles that are not one ungraded single of this card (read in memory only — never stored)
// Price Truth Nov 24 2026: European-language copies excluded like Japanese/Korean (BS1E Mewtwo #10 Nov 23 median $400 carried a
// German and a French copy; without them ~$750 vs PriceCharting ~$821).
const TITLE_BAD = /\b(lot|lots|bundle|x\s?\d+|\d+\s*(cards?|pcs?|pack)|set of|complete set|master set|playset|proxy|custom|sealed|booster|etb|elite trainer|box|tin|japanese|japan|korean|chinese|jpn|kor|german|deutsch|french|fran[cç]ais|italian|italiano|spanish|espa[nñ]ol|portuguese|portugu[eê]s|dutch|nederlands|polish|polski|indonesian|indonesia|thai|psa|cgc|bgs|sgc|tag\s*\d|graded|slab|reverse holo|rev holo|cosmos|stamp)\b/i;

function cfg() { const c = CONFIG[TICKER]; if (!c) { console.error(`no config for ticker ${TICKER}`); process.exit(2); } return c; }
async function get(url) {
  for (let a = 1; a <= 3; a++) {
    // iw-2026-10-06-1 (weekly Oct 7): a hung PriceCharting read held the Oct 5 nightly until GitHub's 6 h cancel.
    // 45 s per read; a timeout counts as a retryable failure like a 5xx.
    let r;
    try { r = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html" }, signal: AbortSignal.timeout(45000) }); }
    catch (e) { if (a === 3) throw new Error("fetch failed/timed out: " + url); await sleep(5000 * a); continue; }
    if (r.status === 429 || r.status === 403 || r.status >= 500) { await sleep(5000 * a); continue; }
    if (!r.ok) throw new Error("HTTP " + r.status);
    return await r.text();
  }
  throw new Error("gave up: " + url);
}

// ---------------- universe: one slot per card on the set's PriceCharting console ----------------
// slot rule (sv151-rebuild-spec): a slot is a title ending in "#<num>"; sealed products have no number; bracketed
// titles ([Reverse Holo], [Holo], [Cosmos Holo], retailer stamps) are variants of the bracketless slot and are
// dropped when a bracketless print exists. Two different cards may share a number in this set (the Classic
// Collection reprints keep their original numbers: Lugia #149 beside Pikachu ex #149), so the slot key is
// name + number, never the number alone.
const CONSOLE_CACHE = new Map();   // slug → rows, shared across tickers in one run (the Bowman trio reads the same two consoles)
async function consoleRows(slug) { if (!CONSOLE_CACHE.has(slug)) CONSOLE_CACHE.set(slug, OFFLINE ? offlineConsole(slug) : await consoleCards(slug)); return CONSOLE_CACHE.get(slug); }
async function universe(c, spec) {
  // spec = the ticker config (main universe) or a subUniverse block; both carry sources[] (or a legacy pcSlug)
  const sources = spec.sources || [{ slug: spec.pcSlug, keep: null }];
  const slots = new Map();
  for (const src of sources) {
  const rows = await consoleRows(src.slug);
  for (const r of rows) {
    if (c.skipTitle && c.skipTitle.test(r.title)) continue;   // a sealed product wearing a card number (SV151 "Poster Collection #49")
    const m = r.title.match(/^(.*?)\s+#([A-Za-z0-9\/-]+)\s*$/) || r.title.match(/^(.*?)\s+([A-Z]\/RGB)\s*$/); if (!m) continue;   // sealed products carry no number; "B/RGB" is a number (Mo, Sep 25: the RGB Mews are set cards); "CPA-EH" is a number
    const name = m[1].replace(/\s*\[[^\]]*\]\s*/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim(), num = m[2];
    // variant rank: bracketless print wins; with none, the plain [Holo] print is the slot (SV151 spec: Machamp #68,
    // Marowak #105, Vaporeon #134, Mewtwo #150, Psychic Energy #207 exist only as holos); Reverse/Cosmos/stamps never win over it
    const rank = !/\[/.test(r.title) ? 0 : /\[holo\]/i.test(r.title) ? 1 : 2;
    const bracket = rank > 0;
    const key = (name + " #" + num).toLowerCase();
    if (src.keep && !src.keep(r.title, name, num)) continue;
    if (exRule(c, { num, name, path: r.path })) continue;   // CONFIG exclusion (G12/G15, Oct 4 2026): never enters the universe
    const cur = slots.get(key);
    if (!cur || rank < cur.rank) slots.set(key, { num, name, title: name + " #" + num, path: r.path, bracket, rank });
  }
  }
  const out = [...slots.values()].map(({ num, name, title, path: p }) => ({ num, name, title, path: p }));
  return sortUni(out);
}
const numOf = (n) => parseInt(String(n).replace(/^[A-Z]+-/i, ""), 10) || 0;
function sortUni(out) { out.sort((a, b) => numOf(a.num) - numOf(b.num) || a.name.localeCompare(b.name)); return out; }
// CONFIG scope (Oct 4 2026): a universe row is excluded by a ticker's `exclude` rules (num and/or name/path pattern, all given
// fields must match); a basket row whose num is in `basketExclude` stays in the basket at weight 0 (tracked, marked, drawn on
// the chase strip and its sub-index line, but not in the level).
function exRule(c, u) {
  for (const r of c.exclude || []) {
    if (r.num == null && !r.name && !r.path) continue;
    if (r.num != null && String(u.num) !== String(r.num)) continue;
    if (r.name && !r.name.test(String(u.name))) continue;
    if (r.path && !r.path.test(String(u.path))) continue;
    return r;
  }
  return null;
}
const exW = (c) => new Set((c.basketExclude || []).map(String));
const lineOnly = (b) => b.w === 0;   // a basketExclude row: in the basket table and strips, weight 0 in the level

// ---------------- screen + mark from one item page read ----------------
const READ_CACHE = new Map();
// SIDX_CACHE=<file> (Sep 28 2026): persist item reads so an --init interrupted by a shell time limit resumes where it
// stopped. Same-day reads only (the file is keyed by TODAY); dates and prices only, never titles (R17).
const DISK = process.env.SIDX_CACHE || null;
if (DISK && fs.existsSync(DISK)) { try { const j = JSON.parse(fs.readFileSync(DISK, "utf8")); if (j.day === TODAY) for (const [k, v] of Object.entries(j.reads || {})) READ_CACHE.set(k, v); } catch (e) {} }
function saveDisk() { if (!DISK) return; fs.writeFileSync(DISK, JSON.stringify({ day: TODAY, reads: Object.fromEntries(READ_CACHE) })); }
async function readCard(slot) {
  if (READ_CACHE.has(slot.path)) { READ_CACHE_HIT = true; return READ_CACHE.get(slot.path); }
  READ_CACHE_HIT = false;
  const r = await readCardUncached(slot); READ_CACHE.set(slot.path, r); saveDisk(); return r;
}
async function readCardUncached(slot) {
  const html = await get("https://www.pricecharting.com/game/" + slot.path);
  const pg = parsePage(html, "Raw");
  if (pg.error) return { error: pg.error, clean30: 0, all30: 0, price: null };
  // re-walk the rows with titles, in memory, for the lot filter (parsePage keeps dates+prices only)
  const start = html.indexOf('<div class="completed-auctions-used"');
  const end = html.indexOf('<div class="completed-auctions-', start + 20);
  const body = html.slice(start, end > 0 ? end : start + 400000);
  const rows = [];
  const floor = bandFloor(slot.path);   // price-band guard (reprint-filter.mjs): null unless the slot is one of the six reprint pairs with disjoint bands
  for (const tr of body.split("<tr").slice(1)) {
    const d = tr.match(/<td class="date">\s*(\d{4}-\d{2}-\d{2})\s*<\/td>/);
    const p = tr.match(/<span class="js-price"[^>]*>\s*\$([\d,]+(?:\.\d+)?)/);
    const t = tr.match(/<td class="title">[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/);
    const tt = t ? t[1].replace(/<[^>]+>/g, " ") : null;
    // reprint filter (Oct 14 2026, tools/lib/reprint-filter.mjs): a 30th Celebration / Celebrations Classic Collection reprint
    // sold under the original's number is not a sale of the original (WOTC consoles + Team Up only)
    const pr = p ? parseFloat(p[1].replace(/,/g, "")) : null;
    const rp = !!(tt && isReprintTitle(tt, slot.path)) || (floor != null && pr != null && pr <= floor);
    // 1st Edition title check (Price Truth, Nov 18 2026; KB P78, ledger O-14): on a "-1st-edition-" item, PriceCharting's
    // ungraded list carries Unlimited copies whose titles never say 1st Edition (BS1E Charizard #4: 6 of 10 rows in 90 days,
    // $500–$4,500, which made the Nov 16 mark $4,500 vs a clean median ~$10,100). Dry run Nov 18 on 7 WOTC 1st Ed holos: every
    // other row in 90 days says "1st"/"First Edition". A row there is clean only if its title says 1st Edition and not Unlimited.
    const edBad = /-1st-edition-/.test(slot.path) && !!tt && (!/\b(1st|first)\b/i.test(tt) || /\bunlimited\b/i.test(tt));
    if (d && p) rows.push({ d: d[1], p: pr, rp, clean: !(tt && TITLE_BAD.test(tt)) && !rp && !edBad });
  }
  const rpN = rows.filter((r) => r.rp).length;
  if (rpN) console.log(`  reprint filter: ${slot.path} — ${rpN} reprint row${rpN === 1 ? "" : "s"} dropped (${rows.filter((r) => r.rp && days(r.d) <= SCREEN.window).length} in the ${SCREEN.window}-day window)${floor != null ? ` · price-band floor $${floor}` : ""}`);
  const in30 = rows.filter((r) => days(r.d) <= SCREEN.window), clean30 = in30.filter((r) => r.clean);
  // wider windows for the HOLO RULE: a holo-tier slot with no clean sale in the ticker window is marked on 90 → 180 → 365 days
  const wide = {};
  for (const w of WIDE) { const cl = rows.filter((r) => r.clean && days(r.d) <= w); wide[w] = { n: cl.length, med: cl.length ? r2(median(cl.map((r) => r.p))) : null }; }
  return { all30: in30.length, clean30: clean30.length, tabCount: pg.tabCount, price: clean30.length ? r2(median(clean30.map((r) => r.p))) : null, lastSale: rows.length ? rows.map((r) => r.d).sort().slice(-1)[0] : null, wide };
}
const WIDE = [90, 180, 365];
// PRICE-BAND GUARD for the six original ↔ 30th reprint pairs (tools/lib/reprint-filter.mjs): the original's stored mark (any
// ticker carrying this path, pre-run snapshot) against the TH26 reprint's stored mark. Off when either is missing or the bands overlap.
function bandFloor(p) {
  const rpPath = REPRINT_PAIRS[p]; if (!rpPath) return null;
  const markOf = (q) => { for (const x of Object.values(ORIG)) { const b = x && Array.isArray(x.basket) && x.basket.find((r) => r.path === q && typeof r.price === "number"); if (b) return b.price; } return null; };
  return reprintFloor(markOf(p), markOf(rpPath));
}
// markFor(read, anchor) → { price, win, n } | null. Every row: the ticker-window median when the window has a clean sale.
// A holo-tier anchor with none widens to the first of 90 / 180 / 365 days that has one; a non-anchor does not (it is
// carried, as before). `thin` is set by the caller: n under the stay threshold in the ticker window.
function markFor(r, anchor) {
  if (r.price != null) return { price: r.price, win: SCREEN.window, n: r.clean30 };
  if (!anchor || !r.wide) return null;
  for (const w of WIDE) if (w > SCREEN.window && r.wide[w] && r.wide[w].med != null) return { price: r.wide[w].med, win: w, n: r.clean30, wn: r.wide[w].n };
  return null;
}
// apply a mark to a basket row (prev* keep the movers contract; win/thin/holo are read by the table, the card file and /card)
function setMark(b, m, date, anchor) {
  b.prevPrice = b.price; b.prevAsOf = b.asOf;
  b.price = m.price; b.asOf = date; b.n30 = m.n; b.carried = false;
  b.win = m.win; if (m.wn != null) b.wn = m.wn; else delete b.wn;
  b.basis = `sold (PriceCharting ungraded, ${m.win}d median)`;
  b.thin = m.n < SCREEN.stay; if (!b.thin) delete b.thin;
  if (anchor) b.holo = true; else delete b.holo;
}

// ---------------- weights: one copy of every card (uncapped, Oct 12 2026); basketExclude rows weigh 0 ----------------
function setWeights(basket, ex) {
  ex = ex || new Set();
  basket.forEach((b) => { b.w = ex.has(String(b.num)) ? 0 : 1; });
  return basket;
}
const basketValue = (basket) => basket.reduce((s, b) => s + b.price * (b.w == null ? 1 : b.w), 0);
const levelOf = (x) => r2(basketValue(x.basket) / x.divisor);
// sub-index: a named subset of the basket, price-weighted, uncapped, base 100 at the same inception — a second line, never the level
function subValue(x, nums, kind) { const inN = (b) => nums.includes(String(b.num)); return x.basket.filter((b) => typeof b.price === "number" && (kind === "ex" ? !inN(b) && b.w !== 0 : inN(b))).reduce((s, b) => s + b.price * (kind === "ex" ? (b.w == null ? 1 : b.w) : 1), 0); }
// EX sub-line (Oct 12 2026): the set without its top card — created by tools/uncap-indices.mjs (or ensureEx() at a mark) when the top card is ≥ EX_AT; marked here like any sub
// screened sub-index (Bowman, Sep 25 2026): its own universe and liquidity screen, price-weighted, uncapped, base 100
async function readUniverse(uni, label) {
  const reads = [];
  for (let i = 0; i < uni.length; i++) {
    const u = uni[i];
    const title = u.title || `${u.name} #${u.num}`;
    try { const r = await readCard(u); reads.push({ ...u, ...r }); console.log(`${String(i + 1).padStart(3)}/${uni.length} ${label} ${title.padEnd(34)} clean30 ${String(r.clean30).padStart(2)} ${r.price == null ? "" : "$" + r.price}${r.error ? " " + r.error : ""}`); }
    catch (e) { reads.push({ ...u, error: e.message, clean30: 0, price: null }); console.log(`${title}: ${e.message}`); }
    if (!READ_CACHE_HIT) await sleep(PAUSE);
  }
  return reads;
}
let READ_CACHE_HIT = false;
const toRow = (r) => ({ num: r.num, name: r.name, path: r.path, price: r.price, n30: r.clean30, basis: `sold (PriceCharting ungraded, ${SCREEN.window}d median)`, asOf: TODAY, w: 1 });
// a fresh basket row from a universe read under the HOLO RULE: anchors enter on any clean sale within a year, the rest on the screen
function entrantRow(r, anchor) {
  const m = anchor ? markFor(r, true) : (r.clean30 >= SCREEN.enter ? markFor(r, false) : null);
  if (!m) return null;
  const b = { num: r.num, name: r.name, path: r.path, price: null, asOf: null, w: 1 };
  setMark(b, m, TODAY, anchor); b.prevPrice = null; b.prevAsOf = null;
  return b;
}
async function subInit(x, c) {
  x.sub = {};
  for (const [k, d] of Object.entries(c.sub || {})) { const v = subValue(x, d.nums); if (!v) continue; x.sub[k] = { name: d.name, nums: d.nums, blurb: d.blurb, divisor: r4(v / 100), history: [{ date: x.inception, level: 100, basketValue: r2(v), note: "inception" }] }; }
  if (c.subUniverse) {
    const d = c.subUniverse;
    const uni = await universe(c, d);
    console.log(`sub ${d.key}: ${uni.length} slots`);
    const reads = await readUniverse(uni, d.key);
    const basket = reads.filter((r) => r.clean30 >= SCREEN.enter && r.price != null).map(toRow);
    const v = basket.reduce((a, b) => a + b.price, 0);
    x.sub[d.key] = { kind: "screened", name: d.name, blurb: d.blurb, universe: uni.map((u) => ({ num: u.num, name: u.name, path: u.path })), basket, divisor: r4(v / 100), history: [{ date: x.inception, level: 100, basketValue: r2(v), priced: basket.length, note: "inception" }] };
    console.log(`sub ${d.key}: basket ${basket.length}/${uni.length} · value $${r2(v)}`);
  }
}
// EX line at a mark (Oct 12 2026): when a sector ticker's top weighted card reaches EX_AT and no EX line exists yet, launch one at
// the index level (no monthly reconstruction here — tools/uncap-indices.mjs does the chained launch; this is the forward fallback).
function ensureEx(x, level, date) {
  if (x.model !== "sector" || (x.sub && x.sub.EX)) return;
  const w = x.basket.filter((b) => typeof b.price === "number" && b.w !== 0), bv = w.reduce((s, b) => s + b.price, 0);
  if (!bv) return;
  const top = w.slice().sort((a, b) => b.price - a.price)[0];
  if (top.price / bv < EX_AT) return;
  const exVal = r2(bv - top.price);
  x.sub = x.sub || {};
  x.sub.EX = { kind: "ex", name: `ex-${top.name}`, nums: [String(top.num)], blurb: `${x.name.replace(/ Index$/, "")} without ${top.name} #${top.num} — the other ${w.length - 1} cards, one copy each. ${top.name} is ${(top.price / bv * 100).toFixed(1)}% of the index; this line is what the rest of the set did.`, divisor: r4(exVal / level), history: [{ date, level, basketValue: exVal, priced: w.length - 1, note: `launched at the index level on ${date}` }] };
  console.log(`${x.ticker}: EX line launched — ${x.sub.EX.name} at ${level} (top card ${(top.price / bv * 100).toFixed(1)}%)`);
}
async function subMark(x, date) {
  for (const [k, sx] of Object.entries(x.sub || {})) {
    if (sx.history && sx.history.length && sx.history[sx.history.length - 1].date === date) continue;   // launched today
    if (sx.kind === "screened") {
      let carried = 0;
      const gctx = { root: ROOT, idx: IDX, ticker: x.ticker, today: date, window: SCREEN.window, bv: sx.basket.reduce((a, b) => a + (b.price || 0), 0), log: console.log };   // move guard, as in --mark
      for (const b of sx.basket) { try { const r = await readCard(b); if (r.price != null && holdIfUnconfirmed(b, { price: r.price, win: SCREEN.window, n: r.clean30 }, gctx)) { /* held at the prior mark */ } else { b.prevPrice = b.price; b.prevAsOf = b.asOf; if (r.price != null) { b.price = r.price; b.asOf = date; b.n30 = r.clean30; b.carried = false; } else { b.carried = true; carried++; } } } catch (e) { b.carried = true; carried++; } if (!READ_CACHE_HIT) await sleep(PAUSE); }
      const v = sx.basket.reduce((a, b) => a + b.price, 0);
      sx.history.push({ date, level: r2(v / sx.divisor), basketValue: r2(v), priced: sx.basket.length - carried, note: carried ? `${carried} carried` : "" });
      continue;
    }
    const v = subValue(x, sx.nums, sx.kind); if (!v) continue; sx.history.push({ date, level: r2(v / sx.divisor), basketValue: r2(v), ...(sx.kind === "ex" ? { priced: x.basket.filter((b) => typeof b.price === "number" && b.w !== 0 && !sx.nums.includes(String(b.num))).length } : {}) });
  }
}

// ---------------- page block (the AH26 mast look, Mo Sep 25: "I prefer the AH26 look") ----------------
// photo key for js/card-img.js name mode: "<name> <num/denom> <imgSet>". The resolver requires every non-numeric token
// of the key in the eBay title, so the key carries only words a listing title actually has ("Pokemon", not "Pokémon TCG").
// (Sep 25 2026 image sweep: 5 of TH26's and 4 of SV151's top-10 photos sat on the placeholder for exactly this reason.)
function imgAttr(b, c) { const u = c.imgSrc && c.imgSrc(b); return u ? "src:" + u : "name:" + imgKey(b, c); }
function imgKey(b, c) { if (c.imgKey) return c.imgKey(b); if (c.imgNot) return imgKeyBase(b, c) + ' ' + c.imgNot; return imgKeyBase(b, c); }
function imgKeyBase(b, c) { const num = /^\d+$/.test(String(b.num)) && c.denom ? `${b.num}/${c.denom}` : String(b.num); return `${b.name} ${num} ${c.imgSet || c.set}`; }
function deskIds(x) {
  const m = {};
  try { const d = JSON.parse(fs.readFileSync(path.join(ROOT, "data/auction-desk.json"), "utf8")); const fam = /^(BOW|BB|BCB|BD)\d/.test(x.ticker) ? /^(BOW|BB|BCB|BD)\d/ : null;   // the Bowman family shares one desk (a card is searched once)
    for (const c of d.cards || []) if ((c.index === x.ticker || (fam && fam.test(String(c.index)))) && c.num) m[(String(c.name || "") + "#" + String(c.num)).toLowerCase()] = c.id; } catch (e) {}
  // cards the price engine already tracks (data/watchlist.json) are searched by /api/auctions under their engine id —
  // reuse it rather than adding a desk entry that would search the same card twice (Bowman, Sep 25 2026)
  try {
    const w = JSON.parse(fs.readFileSync(path.join(ROOT, "data/watchlist.json"), "utf8"));
    for (const c of w.cards || w) {
      if (!c || !/-auto$|^(ethan-holliday|andrew-fischer|aiva-arquette|wehiwa-aloy|daniel-pierce|marek-houston|gage-jump|justin-gonzalez|edward-florentino|seong-jun-kim)$/.test(c.id) || c.cardType !== "chrome-auto") continue;
      const nm = String(c.label || "").split(" — ")[0].trim().toLowerCase();
      for (const b of x.basket) if (String(b.name).toLowerCase() === nm && /^CPA-/i.test(String(b.num)) && !m[(String(b.name) + "#" + String(b.num)).toLowerCase()]) m[(String(b.name) + "#" + String(b.num)).toLowerCase()] = c.id;
    }
  } catch (e) {}
  return m;
}
// WOTC print families (Sep 30 2026): 1st Edition, Shadowless and Unlimited are different collectibles — each index links its siblings
const FAMILIES = [["BS1E", "BSSL", "BS99"], ["JU1E", "JU99"], ["FO1E", "FO99"], ["TR1E", "TR00"], ["NG1E", "NG00"], ["NDC1E", "NDC01"], ["NR1E", "NR01"], ["ND1E", "ND02"]];
const PRINTS = Object.fromEntries(FAMILIES.flatMap((f) => f.map((t) => [t, f])));
const PRINT_LBL = { BS1E: "1st Edition", BSSL: "Shadowless", BS99: "Unlimited", JU1E: "1st Edition", JU99: "Unlimited", FO1E: "1st Edition", FO99: "Unlimited", TR1E: "1st Edition", TR00: "Unlimited", NG1E: "1st Edition", NG00: "Unlimited", NDC1E: "1st Edition", NDC01: "Unlimited", NR1E: "1st Edition", NR01: "Unlimited", ND1E: "1st Edition", ND02: "Unlimited" };
// iw-2026-10-03-1 (desk Oct 3): "w/w" is the move vs the newest mark at least 5 days before the latest — the badge rule
// (tools/build-badges.mjs weekMove). On Mon/Thu tickers the previous mark is 3–4 days back, so "w/w" against it was not a week.
// iw-2026-10-07-1 (CoS Oct 7): a level-neutral divisor op (holo rule, reconstitution) is a history row with kind "divisor" —
// a change of measure, not a mark. "re-marked", w/w and the mark count read market marks only; the chart/pages keep the row.
const marksOnly = (h) => (Array.isArray(h) ? h : []).filter((r) => r && r.kind !== "divisor");
function weekBase(h) {
  h = marksOnly(h);
  if (!Array.isArray(h) || h.length < 2) return null;
  const last = h[h.length - 1];
  for (let i = h.length - 2; i >= 0; i--) if ((new Date(last.date) - new Date(h[i].date)) / 86400000 >= 5 && h[i].level > 0) return h[i];
  return null;
}
/* Q-044 (Build Loop, Nov 26 2026; Growth Lab LAB-2, hypothesis H4, CoS-approved): a "Quote this" line under the plain read on four
   index pages, so a writer can cite the set number in one copy. Every value is read from data/indices.json here: the latest market
   mark's level and date, and the move against the newest market mark at least 7 days before it. No 7-day pair, or a latest mark that
   holds or carries a card, → level and date only. Copy = the sentence + the page's plain URL (no tag, no eBay link) and GA4 quote_copy. */
const QUOTE_TICKERS = new Set(["BB26", "BCB26", "BS99", "NG1E"]);
const MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function quoteLine(x, c, h) {
  if (!QUOTE_TICKERS.has(x.ticker) || !x.page || !h.length) return "";
  const last = h[h.length - 1];
  if (!(last.level > 0)) return "";
  let base = null;
  for (let i = h.length - 2; i >= 0; i--) if ((new Date(last.date) - new Date(h[i].date)) / 86400000 >= 7 && h[i].level > 0) { base = h[i]; break; }
  const held = /held|carried|re-read/i.test(String(last.note || ""));
  const d = String(last.date).slice(0, 10).split("-"), when = `${MON3[+d[1] - 1]} ${+d[2]}, ${d[0]}`;
  const setName = String(c.name || x.name || x.ticker).replace(/\s+Index$/i, "");
  const mv = base && !held ? (last.level / base.level - 1) * 100 : null;
  const sent = `${setName} index ${last.level.toFixed(2)}${mv == null ? "" : `, ${mv >= 0 ? "+" : "−"}${Math.abs(mv).toFixed(1)}% in 7 days`} (ShopCardHub, marks through ${when})`;
  const url = "https://www.shopcardhub.com" + x.page;
  const js = `var b=this,t=b.parentNode.getAttribute('data-quote')+' '+b.getAttribute('data-url');(navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t):Promise.reject()).then(function(){b.textContent='Copied'},function(){window.prompt('Copy this line',t)});if(typeof gtag==='function')gtag('event','quote_copy',{ticker:'${x.ticker}'})`;
  return `<p class="sidx-quote" data-quote="${esc(sent)}" data-tk="${x.ticker}" style="min-height:2.6em;margin:10px 0 0;font-size:13px;line-height:1.4;display:flex;flex-wrap:wrap;align-items:center;gap:8px"><span><b>Quote this:</b> ${esc(sent)}</span><button type="button" class="sidx-quote-btn" data-url="${url}" onclick="${js}" style="font:inherit;font-size:12px;padding:3px 10px;border:1px solid currentColor;border-radius:4px;background:transparent;color:inherit;cursor:pointer">Copy</button></p>`;
}
function block(x, c, opt = {}) {
  // B67 (Oct 9 2026): the index IS the page on a standalone index page, so its title is the page's one <h1>;
  // on a host page that already has an <h1> (the 30th guide) the block keeps an <h2>. bake() decides.
  const H = opt.h1 ? "h1" : "h2";
  // R13 (Retention Desk, Oct 9 2026): when the plain read carries the whole-set cost line, the method note says what it is.
  const fcTxt = PR.finishCost && PR.finishCost(x.ticker, x) ? " The plain read's whole-set figure is the plain sum of every priced card's sold mark, one copy each, raw and uncapped, with its window and date printed; its change compares the same cards at two market marks at least five days apart and never across a divisor row. It is what the set costs to buy, not a level." : "";
  const h = marksOnly(x.history), last = h[h.length - 1] || null, prev = weekBase(h);
  const lvl = last ? last.level : null;
  const wow = prev && last ? (last.level / prev.level - 1) * 100 : null;
  const bv = basketValue(x.basket), rows = x.basket.slice().sort((a, b) => b.price * b.w - a.price * a.w);
  const wts = rows.map((b) => (b.price * b.w) / bv);
  const hhi = wts.reduce((s, w) => s + w * w, 0), eff = hhi ? 1 / hhi : 0;
  const top = wts[0] || 0, top5 = wts.slice(0, 5).reduce((s, w) => s + w, 0), weighted = rows.filter((b) => !lineOnly(b)).length;
  const pct = (v, d) => v == null ? "—" : (v > 0 ? "+" : "") + v.toFixed(d == null ? 1 : d) + "%";
  const cls = (v) => v > 0 ? "up" : v < 0 ? "dn" : "flat";
  const money = (n, d) => "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d });
  const desk = deskIds(x);
  const hero = rows[0];
  // Pokémon tickers get the grade-link group (Sep 30 2026, Mo): Raw baked + PSA 9 · PSA 10 · TAG built by js/grade-links.js
  // from data-q, one Buy-It-Now/Auctions switch per table, and the card name opens /card?id=… (the ladder page).
  const GL = (c.imgSub || "pokemon") === "pokemon" && !c.kindPlural, wotc = WOTC.has(x.ticker), ed = EDITION[x.ticker] || null;
  // weight cell: price ÷ basket value (uncapped); line-only rows (basketExclude) read "line" — tracked and marked, weight 0 in the level
  const wCell = (b, w) => lineOnly(b) ? '<span title="tracked as its own line, not in the weighted basket — see the method note">line</span><i title="not in the weighted basket">‡</i>' : `${(w * 100).toFixed(1)}%`;
  // card keys in table order (= data/cards order): a second card on the same number gets "<num>-<name>" (Classic Collection
  // reprints in CEL21 / TH26), so its customid and /card link never collide with the first (Oct 5 2026)
  const KEYS = assignKeys(ROOT, x.ticker, rows.concat(x.universe || [])); rows.forEach((b) => { b.key = KEYS.get(b.path || `${b.name}#${b.num}`); });   // sticky keys (Oct 14 2026, lib/card-files.mjs)
  // HOLO RULE labels: a holo-tier row says so; a thin one names the window its mark came from (never a silent stale price)
  const subLbl = (b) => `${b.cc ? ` · <span class="cc" title="a reprint of an older card on its original number — not the original card">${CC_LABEL}</span>` : ""}${b.holo ? " · holo" : ""}${b.thin ? ` · <span class="thin" title="fewer than ${SCREEN.stay} clean raw sales in ${SCREEN.window} days — standing constituent under the holo rule, marked on the nearest window with sales">thin · ${b.win && b.win !== SCREEN.window ? `${b.wn} sale${b.wn === 1 ? "" : "s"}, ${b.win}-day median` : `${b.n30} sale${b.n30 === 1 ? "" : "s"}`}</span>` : ""}${b.carried ? " · carried " + mdy(b.asOf) : ""}${b.ptHold ? ` · <span class="thin" title="this mark rests on sold rows that may be a different printing; it is being re-read and is not narrated as a price or a move">being re-read</span>` : ""}${b.heldMove ? ` · <span class="thin" title="a ${mdy(b.heldMove.since)} read proposed ${money(b.heldMove.proposed)} (${b.heldMove.why}); the prior mark stands until a second read or deeper sales confirm it">held · read ${money(b.heldMove.proposed)} unconfirmed</span>` : ""}`;
  // G28 (Bowman KB 🔴, Night Crew Nov 13 2026): a Bowman code can repeat on one list (CPA-WA = Wehiwa Aloy, 2026 Bowman (May)
  // and Wandy Asigen, 2026 Bowman Chrome (Sep); KB 02 §2 / 08 §2). When it does, the row names its product, read from which
  // release index holds the card's path (BB26 = May, BCB26 = September); same-product twins keep the player name as the tiebreak.
  const DUP = new Map(); for (const b of rows) DUP.set(b.num, (DUP.get(b.num) || new Set()).add(b.path || b.name));
  // Price Truth Nov 19 2026 (G28): the BOW sub-index tiles ("all releases") name each card's product too, and sub-index
  // baskets (BB26·BASE / BCB26·BASE) feed the map, so "Angeibel Gomez #BCP-194" reads "· 2026 Bowman Chrome".
  const PROD = new Map(); if (/^BOW\d/.test(x.ticker)) for (const [t, lbl] of [["BB" + x.ticker.slice(3), "2026 Bowman"], ["BCB" + x.ticker.slice(3), "2026 Bowman Chrome"]]) { const s = IDX[t]; if (s) for (const u of [s, ...Object.values(s.sub || {})].flatMap((v) => (v.basket || []).concat(v.universe || []))) if (u.path && !PROD.has(u.path)) PROD.set(u.path, lbl.replace("2026", "20" + x.ticker.slice(3))); }
  const dupLbl = (b) => { const set = DUP.get(b.num); if (!set || set.size < 2) return ""; const p = PROD.get(b.path); const others = [...set].map((k) => PROD.get(k)); return p && others.some((o) => o && o !== p) ? ` · ${esc(p)}` : ""; };
  const salesCell = (b) => `${b.n30}${b.win && b.win !== SCREEN.window ? `<small title="clean sales in the ${b.win}-day window the mark came from"> · ${b.wn} in ${b.win}d</small>` : ""}`;
  // BET-20261120-1 (Night Crew Nov 23): the row's eBay search as one function, so the "moved the index most" tile's button
  // (js/plain-read.js tiles(), opts.mvUrl) uses the exact search its row uses, only with customid=index-mover-<page slug>.
  const rowUrl = (b, customid) => { const q0 = c.ebayQuery(b.name, b.num); return ebaySearchUrl({ q: GL ? q0 + " " + rawNot(x.ticker) + (wotc ? " -1st -shadowless" : ed === "shadowless" ? " -1st" : "") + (RAW_EXTRA[x.ticker] || "") : q0, customid, sacat: c.sacat || SACAT_TCG, av: b.price >= 200 }); };
  const row = (b, i) => {
    const w = (b.price * b.w) / bv;
    const cid = cardId(x.ticker, b.key || b.num);
    const q0 = c.ebayQuery(b.name, b.num);
    const url = rowUrl(b, cid);
    if (GL) {
      const thumbG = i < 10 ? `<span data-card-img="${esc(imgAttr(b, c))}" data-card-name="${esc(b.name)} #${esc(b.num)} ${esc(c.set)}" data-card-sub="${esc(c.imgSub || "pokemon")}" data-card-size="thumb" data-card-surface="${x.ticker.toLowerCase()}-list" data-card-link="off"></span>` : "";
      const dkG = (String(b.name) + "#" + String(b.num)).toLowerCase(); const slotG = desk[dkG] ? `<span class="sidx-auc-slot" data-auc-card="${esc(desk[dkG])}"></span>` : '<span class="sidx-auc-slot"></span>';
      return `<tr data-q="${esc(q0)}" data-cid="${cid}"${b.price >= 200 ? ' data-av="1"' : ""}><td class="rk">${i + 1}</td><td class="nm"><div class="nm-cell">${thumbG}<div><b><a class="cardlk" href="${staticPage(cid) || enginePage(x.ticker, b) || "/card?id=" + cid}" title="Raw vs PSA 9 vs PSA 10 vs TAG — the card's price ladder">${esc(b.name)}</a></b><small>#${esc(b.num)}${dupLbl(b)}${subLbl(b)}</small></div></div></td><td class="num">${b.ptHold ? '<span class="dim" title="raw mark under review (Price Truth); still counted in the level at its last mark">re-read</span>' : money(b.price)}</td><td class="num">${wCell(b, w)}</td><td class="num dim">${salesCell(b)}</td><td class="act g"><span class="act-w g"><button type="button" class="sch-track-card" data-name="${esc(b.name)} #${esc(b.num)} — ${esc(c.set)}" data-set="${esc(c.set)}" data-cat="${esc(c.cat || "pokemon")}" data-grade="Raw" data-price="${b.price}" title="Watch this card">★</button><span class="glk"><a class="ebay g-raw" data-g="raw" href="${url}" target="_blank" rel="sponsored nofollow noopener" title="Raw (ungraded) copies on eBay${b.price >= 200 ? " — Authenticity Guarantee filter on" : ""}">Raw</a></span>${slotG}</span></td></tr>`;
    }
    const thumb = i < 10 ? `<span data-card-img="${esc(imgAttr(b, c))}" data-card-name="${esc(b.name)} #${esc(b.num)} ${esc(c.set)}" data-card-sub="${esc(c.imgSub || "pokemon")}" data-card-size="thumb" data-card-surface="${x.ticker.toLowerCase()}-list" data-card-link="off"></span>` : "";
    const dk = (String(b.name) + "#" + String(b.num)).toLowerCase(); const slot = desk[dk] ? `<span class="sidx-auc-slot" data-auc-card="${esc(desk[dk])}"></span>` : "";
    return `<tr><td class="rk">${i + 1}</td><td class="nm"><div class="nm-cell">${thumb}<div><b>${(staticPage(cid) || enginePage(x.ticker, b)) ? `<a class="cardlk" href="${staticPage(cid) || enginePage(x.ticker, b)}">${esc(b.name)}</a>` : esc(b.name)}</b><small>#${esc(b.num)}${dupLbl(b)}${subLbl(b)}</small></div></div></td><td class="num">${b.ptHold ? '<span class="dim" title="raw mark under review (Price Truth); still counted in the level at its last mark">re-read</span>' : money(b.price)}</td><td class="num">${wCell(b, w)}</td><td class="num dim">${salesCell(b)}</td><td class="act"><span class="act-w"><button type="button" class="sch-track-card" data-name="${esc(b.name)} #${esc(b.num)} — ${esc(c.set)}" data-set="${esc(c.set)}" data-cat="${esc(c.cat || "pokemon")}" data-grade="Raw" data-price="${b.price}" title="Watch this card">★</button><a class="ebay" href="${url}" target="_blank" rel="sponsored nofollow noopener">${b.price >= 200 ? "Authenticated" : "Listings"} →</a>${slot || '<span class="sidx-auc-slot"></span>'}</span></td></tr>`;
  };
  const top10 = rows.slice(0, 10).map(row).join(""), rest = rows.slice(10).map((b, i) => row(b, i + 10)).join("");
  // CHASE strip (Sep 26 2026, Mo: high-ticket cards in the first buy position — eBay pays ~3% of the sale, so the
  // $700 card is worth twenty ETB clicks). Top 3 constituents by their own dated sold mark, one tagged link each
  // (customid <tk>-<num>-chase). States the mark the table already publishes; not a call.
  // The pool is every marked basket row INCLUDING line-only rows (G20, Oct 4 2026): the chase strip is about the cards that
  // carry the set for a buyer, not about index weights — TH26's RGB Mews left the weighted basket but stay on the strip.
  const chasePool = rows.concat(Object.values(x.sub || {}).filter((sx) => sx.kind !== "screened" && Array.isArray(sx.nums)).flatMap((sx) => x.basket.filter((b) => sx.nums.includes(String(b.num)) && !rows.includes(b))));
  const chaseTop = chasePool.filter((b) => typeof b.price === "number" && b.price >= 50).sort((a, b) => b.price - a.price).slice(0, 3);
  const MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const mdShort = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "")); return m ? `${MONS[+m[2] - 1]} ${+m[3]}` : ""; };
  // Price Truth, Nov 24 2026 (sweep check 4): a strip card marked on fewer than 3 sales is never narrated as "recent sales" —
  // it says "thin · N sales" the way the table does (BOW26/BB26 Wei-En Lin #CPA-WL $115 on 2 sales, Nov 23 mark).
  const chaseN = (b) => (b.win && b.win !== SCREEN.window && b.wn != null ? b.wn : b.n30);
  const chaseBasis = (b) => { const n = chaseN(b); return n != null && n < 3 ? `thin · ${n} sale${n === 1 ? "" : "s"}` : "recent sales"; };
  const chase = chaseTop.length < 2 ? "" : `<div class="chase" id="${x.ticker.toLowerCase()}-chase" data-chase="${x.ticker}">
    <div class="ck"><b>Chase</b> · the ${chaseTop.length} priciest · dated · the cards that carry this set</div>
    <div class="cg">${chaseTop.map((b, i) => {
      const cid = `${x.ticker.toLowerCase()}-${String(b.num).toLowerCase().replace(/[^a-z0-9]+/g, "-")}-chase`;
      const url = ebaySearchUrl({ q: c.ebayQuery(b.name, b.num), customid: cid, sacat: c.sacat || SACAT_TCG, av: b.price >= 200 });
      return `<a class="cc" href="${url}" target="_blank" rel="noopener sponsored" title="${esc(b.name)} #${esc(b.num)} — live eBay listings" onclick="if(typeof gtag==='function')gtag('event','chase_click',{item:'${esc(cid)}',page:location.pathname})"><span class="ci" data-card-img="${esc(imgAttr(b, c))}" data-card-name="${esc(b.name)} #${esc(b.num)} ${esc(c.set)}" data-card-sub="${esc(c.imgSub || "pokemon")}" data-card-size="row" data-card-surface="${x.ticker.toLowerCase()}-chase" data-card-link="off"></span><span class="cn">${esc(b.name)} #${esc(b.num)}${b.cc ? " · " + CC_LABEL : ""}</span><span class="cp">${b.ptHold ? `<b>—</b><small>raw mark being re-read</small>` : `<b>${b.price >= 100 ? "$" + Math.round(b.price).toLocaleString("en-US") : money(b.price)}</b><small>${chaseBasis(b)} · ${mdShort(b.asOf || (last && last.date))}</small>`}</span><span class="cgo">${b.price >= 200 ? "Authenticated on eBay" : "Listings on eBay"} &rarr;</span></a>`;
    }).join("")}</div>
    <div class="cf">Price per card, from the table below: a median of recent dated sales (not one sale), dated to the read. Links open live eBay listings (affiliate; ShopCardHub earns a commission at no cost to you).</div>
  </div>`;
  // Name what is out (Pokémon KB G12/G13/G14, Oct 4 2026): up to 12 cards out of the basket are listed by name, not counted;
  // CONFIG exclusions are named with their reason; line-only rows are explained by the ticker's note.
  const inB = new Set(x.basket.map((b) => b.path));
  const isHolo = holoOf(c), holoN = x.basket.filter((b) => b.holo && !lineOnly(b)).length, thinN = x.basket.filter((b) => b.holo && b.thin && !lineOnly(b)).length;
  const outAll = x.universe.filter((u) => !inB.has(u.path)), outHolo = outAll.filter((u) => isHolo(u)), outRows = outAll.filter((u) => !isHolo(u));
  const outTxt = (!outRows.length ? (weighted < x.basket.length ? `Every non-holo card in the universe is in the basket; ${x.basket.length - weighted} card${x.basket.length - weighted === 1 ? "" : "s"} weigh 0 in the level (explained below).` : outHolo.length ? "" : "Every card in the universe is in the basket.")
    : outRows.length <= 12 ? `${outRows.length} of ${x.universe.length} cards ${outRows.length === 1 ? "is" : "are"} in the universe but not the basket — too few clean sales in the trailing ${SCREEN.window} days at the last screen: ${outRows.map((u) => `${u.name} #${u.num}`).join(", ")}.`
    : c.sacat === SACAT_SPORTS
      // Bowman KB G38: no holo rule for sports tickers, so the >12 branch must not use the Pokémon "non-holo" wording
      ? `${outRows.length} of ${x.universe.length} cards ${outRows.length === 1 ? "is" : "are"} in the universe but not the basket — too few clean sales in the trailing ${SCREEN.window} days at the last screen.`
      : `${outRows.length} of ${x.universe.length} cards ${outRows.length === 1 ? "is" : "are"} in the universe but not the basket (non-holo cards below the screen).`)
    + (outHolo.length ? ` ${outHolo.length} holo-tier card${outHolo.length === 1 ? " is" : "s are"} tracked but unpriced — no clean raw sale in the last year: ${outHolo.map((u) => `${u.name} #${u.num}`).join(", ")}.` : "");
  // Bowman KB G63 (run 43; Build Loop Q-039, Nov 26 2026): two BOW26 universe rows are not 1st Bowman autos. Until the Index
  // Keeper's logged universe correction removes them, the method note says so; the sentence drops itself once they are gone.
  const NOT_FIRST = { BOW26: [
    { num: "CPA-EHO", name: "Ethan Holliday", why: "a September Mega Box auto; his 1st is 2026 Bowman #CPA-EH" },
    { num: "CPA-MC", name: "Max Clark", why: "his 1st is 2023 Bowman Draft #CDA-MC" }] };
  const nfOut = (NOT_FIRST[x.ticker] || []).filter((n) => outRows.some((u) => String(u.num) === n.num));
  const notFirstTxt = !nfOut.length ? "" : ` ${nfOut.length === 2 ? "Two of these are not 1st Bowman autos and come" : "One of these is not a 1st Bowman auto and comes"} out at the next logged universe correction: ${nfOut.map((n) => `${n.name} #${n.num} (${n.why})`).join(" and ")}.`;
  // RELEASE-WINDOW ENTRY (Oct 8 2026): say so on the page while the window is open or once it has admitted anyone
  const rwLeft = entryWindowLeft(c), rwRows = (x.screenLog || []).filter((r) => /release window/.test(r.note || ""));
  const rwTxt = rwLeft || rwRows.length ? ` Release window: for the first ${c.entryWindowDays == null ? ENTRY_WINDOW_DAYS : c.entryWindowDays} days after release${rwLeft ? ` (it closes ${rwClose(c)})` : ""}, a card that newly clears the screen enters at the next mark rather than waiting for the quarter — a new set's chase cards list their sales late, so a one-time screen at inception would leave them out; exits still wait for the reconstitution${rwRows.length ? ` (${rwRows.reduce((n, r) => n + (r.entered || 0), 0)} entered this way so far, last ${mdy(rwRows[rwRows.length - 1].date)})` : ""}.` : "";
  // Bowman KB G39 (ruled Oct 21; copy run 43; Build Loop Q-040, Nov 26 2026): BOW26's window runs from the September release, so
  // it admits May cards whose own BB26 window had closed. Computed from data/indices.json: BOW26 basket rows that sit in the BB26
  // universe but not the BB26 basket (matched on number + name). The sentence drops itself if none remain.
  const WIN_PEER = { BOW26: { peer: "BB26", from: "September", what: "May" } }, wp = WIN_PEER[x.ticker], wpx = wp && IDX[wp.peer];
  const wpKey = (u) => `${u.num}|${u.name}`, wpIn = wpx ? new Set((wpx.universe || []).map(wpKey)) : null, wpB = wpx ? new Set((wpx.basket || []).map(wpKey)) : null;
  const wpRows = wpx ? (x.basket || []).filter((u) => wpIn.has(wpKey(u)) && !wpB.has(wpKey(u))) : [];
  const NUMW = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  const wpTxt = rwTxt && wpRows.length ? ` ${x.ticker}'s window runs from the ${wp.from} release, so it has admitted ${NUMW[wpRows.length] || wpRows.length} ${wp.what} card${wpRows.length === 1 ? "" : "s"} that ${wp.peer}'s own window had already closed on: ${wpRows.map((u) => `${u.name} #${u.num}`).join(", ").replace(/, ([^,]*)$/, " and $1")}.` : "";
  const holoTxt = holoN ? ` The holo rule: ${holoN} holo-tier cards (holos, Shinings, Crystals, secret and illustration rares — by printed rarity) are standing constituents. They are never screened out, because a set's value sits in its holos and raw holos trade slower than commons precisely because they cost more; ${thinN ? `${thinN} of them currently sell fewer than ${SCREEN.stay} times in ${SCREEN.window} days and are marked on the nearest window with clean sales (90, 180 or 365 days), flagged thin and dated in the table` : `all of them currently clear the screen on their own`}.` : "";
  const exTxt = (c.exclude || []).filter((r) => r.label).length ? `Left out of the universe on purpose: ${(c.exclude || []).filter((r) => r.label).map((r) => r.label).join("; ")}.` : "";
  const noteTxt = typeof c.note === "function" ? c.note(x) : c.note;
  // "All N cards" — a/b-numbered printings share a slot number, so the numbered count is stated beside the row count
  const abNums = [...new Set(x.universe.filter((u) => /\d[ab]$/i.test(String(u.num))).map((u) => String(u.num).replace(/[ab]$/i, "")))];
  const slotN = new Set(x.universe.map((u) => String(u.num).replace(/(\d)[ab]$/i, "$1"))).size;
  const countLine = c.countLine ? c.countLine(x) : `All ${x.universe.length} cards of ${c.set}${abNums.length ? ` (${slotN} numbered slots; #${abNums.join(", #")} were printed in a and b versions)` : ""}`;
  // sub-index strips (one line each)
  const subs = Object.entries(x.sub || {}).map(([k, sx]) => {
    const sh = sx.history || [], sl = sh[sh.length - 1], sp = sh.length > 1 ? sh[sh.length - 2] : null;
    const sw = sp ? (sl.level / sp.level - 1) * 100 : null;
    // G70 (Price Truth, Nov 18 2026; ledger O-04): a screened sub-index whose latest mark re-priced fewer than 3 cards prints
    // no % headline (BCB26·BASE "▲ +29.6%" came from 1 priced card, 2 carried). It prints the count instead. Level untouched.
    const thin = sx.kind === "screened" && sl && typeof sl.priced === "number" && sl.priced < 3;
    const carriedN = thin ? (sx.basket || []).filter((b) => b.carried).length : 0;
    const thinTxt = thin ? `${sl.priced} priced${carriedN ? ` · ${carriedN} carried` : ""} — too few for a move` : "";
    // Q-002 · Bowman KB G22 L10 (Build Loop, Nov 26 2026): a screened sub-index move that rests on carried cards says how many
    // cards it rests on ("on 7 priced · 3 carried"), and a carried card row prints its carried-since date; prices under $10 print
    // cents, so a $1.36 mark never reads "$1". Display only: levels and marks unchanged.
    const carriedAll = sx.kind === "screened" ? (sx.basket || []).filter((b) => b.carried).length : 0;
    const restsTxt = !thin && sw != null && carriedAll && sl && typeof sl.priced === "number" ? ` <small>on ${sl.priced} priced · ${carriedAll} carried</small>` : "";
    // Q-147 · IW F5 (Dec 7 2026): a Price Truth held row prints "re-read" on sub-index / ex lines too, as the table does (l.795/799).
    const rowPx = (b) => b.ptHold ? `<span class="dim" title="raw mark under review (Price Truth); not narrated as a price">re-read</span>` : `<b>${money(b.price, b.price < 10 ? 2 : 0)}</b>${b.carried ? ` <small>carried since ${esc(mdy(b.lastSale || b.asOf))}</small>` : ""}`;
    const cards = sx.kind === "screened" ? sx.basket.slice().sort((a, b) => b.price - a.price) : sx.kind === "ex" ? x.basket.filter((b) => typeof b.price === "number" && b.w !== 0 && !sx.nums.includes(String(b.num))).sort((a, b) => b.price - a.price) : x.basket.filter((b) => sx.nums.includes(String(b.num)));
    const shown = sx.kind === "screened" || sx.kind === "ex" ? cards.slice(0, 3) : cards;
    // P75 (Price Truth, Nov 15 2026): the EX blurb stored at launch (uncap-indices / ensureEx) carries the excluded card's weight
    // on THAT day (e.g. SK03 "29.4%" from Oct 12) while the method text beside it prints the live top weight. The weight is
    // re-computed here from the live basket at every bake; if the card has no live price, the weight clause is dropped (hold).
    const exW = sx.kind === "ex" ? (() => { const v = x.basket.filter((b) => sx.nums.includes(String(b.num)) && typeof b.price === "number").reduce((s, b) => s + b.price * (b.w == null ? 1 : b.w), 0); return v > 0 && bv > 0 ? v / bv : null; })() : null;
    const blurbTxt = sx.kind === "ex" && /^.* is [\d.]+% of the index; /.test(sx.blurb || "")
      ? (exW == null ? (sx.blurb || "").replace(/ [^.—]*? is [\d.]+% of the index; /, " ") : (sx.blurb || "").replace(/ is [\d.]+% of the index; /, ` is ${(exW * 100).toFixed(1)}% of the index; `))
      : (sx.blurb || "");
    // Q-028 (Build Loop, Nov 26 2026; O-95): the EX line's stored name "ex-Charizard" printed as "SK03·EX EX-CHARIZARD" (doubled
    // ticker, caps CSS). Display only: "ex-" reads "without" here; data/indices.json keeps its name.
    return `<div class="sidx-subidx"><span class="sidx-subidx-k"><b>${x.ticker}·${esc(k)}</b> ${esc(sx.kind === "ex" ? String(sx.name || "").replace(/^ex-/i, "without ") : sx.name)}</span><span class="sidx-subidx-lv">${sl ? sl.level.toFixed(2) : "—"}</span><span class="sidx-subidx-w ${thin ? "" : cls(sw == null ? 0 : sw)}">${thin ? thinTxt : sw == null ? "first mark" : (sw >= 0 ? "▲ " : "▼ ") + pct(sw) + restsTxt}</span><span class="sidx-subidx-cards">${shown.map((b) => `<i>${esc(b.name)} #${esc(b.num)}${/^BOW\d/.test(x.ticker) && PROD.get(b.path) ? ` · ${esc(PROD.get(b.path))}` : ""} ${rowPx(b)}</i>`).join("")}${(sx.kind === "screened" || sx.kind === "ex") && cards.length > 3 ? `<i>+${cards.length - 3} more</i>` : ""}</span>${sh.length > 1 ? `<span class="sidx-subidx-sp">${ST_spark(sh.map((r) => r.level))}</span>` : ""}<span class="sidx-subidx-n">${cards.length} cards${sx.kind === "screened" && sx.universe ? ` of ${sx.universe.length}` : ""} · price-weighted · uncapped · ${sx.baseDate ? `100 = ${baseMon(sx.kind === "ex" ? x : sx)} (${sx.kind === "ex" ? "same base month as the index" : "release month"})` : sx.kind === "ex" ? `launched at the index level ${mdy(sx.history[0].date)}` : `base 100 at ${mdy(x.inception)}`} — ${esc(blurbTxt)}</span></div>`;
  }).join("");
  // the #1 card's photo lives in the "Priciest card" tile (was the mast figure); the tile text is the plain-read module's
  const topImg = `<span data-card-img="${esc(imgAttr(hero, c))}" data-card-name="${esc(hero.name)} #${esc(hero.num)} ${esc(c.set)}" data-card-sub="${esc(c.imgSub || "pokemon")}" data-card-size="card" data-card-surface="${x.ticker.toLowerCase()}-hero"></span>`;
  // P0-C chart-first (Mo, Oct 23 2026 — DESIGN-DIRECTIVE-2026-10-23 §4): the plain read is four baked parts (line under the
  // level, one sentence under the chart, two tiles, the "how to read" text for the toggle); null for a pre-activation ticker.
  const parts = PR.bakeParts(x.ticker, x, { accent: "var(--sidx)", topImg, link: c.checklist ? clLink(c.checklist) : null, mvUrl: (b) => (b && b.name ? rowUrl(b, "index-mover-" + String(x.page || c.page || "").replace(/^\//, "")) : null), slug: String(x.page || c.page || "").replace(/^\//, "") });
  const family = c.cat === "baseball" ? "Bowman Baseball" : c.cat === "football" ? "Bowman Football" : c.cat === "basketball" ? "Bowman Basketball" : "Pokémon";
  const levelLine = parts ? parts.line : `<div class="pr-line">${baseLine(x)}</div>`;
  // everything that used to sit in the hero — the set description, the base/stamp line, the quant strip and the method —
  // goes behind one toggle (directive §2.4 "behind the index"). Nothing is removed and no figure changes.
  const how = PR.howWrap(x.ticker, `
    <p class="sidx-sub">${c.kindPlural ? `Every ${esc(c.kindPlural.replace(/s$/, ""))} in ${esc(c.set)} — ${x.universe.length} cards, ${weighted} trading — priced` : `${esc(countLine)}, priced`} from dated sold comps and re-marked Monday and Thursday. ${baseSentence(x)} This block tracks the ${c.kindPlural ? "class" : "set"}; it does not recommend cards.</p>
    <p class="pr-stamp"><b class="sidx-cost" title="what one copy of every priced card in the basket costs at the latest sold marks — the number the level indexes">${money(bv, 0)} for one of each</b> · ${weighted < rows.length ? `${weighted} of ${rows.length} cards in the level` : `${weighted} cards`} · ${baseLine(x)} · re-marked ${last ? mdy(last.date) : "—"}${wow == null ? "" : parts && parts.facts && parts.facts.rr ? ` · <span class="flat">w/w move re-read (${parts.facts.rr.n} ${parts.facts.rr.n === 1 ? "card" : "cards"} under review)</span>` : ` · <span class="${cls(wow)}">${wow >= 0 ? "▲" : "▼"} ${pct(wow)} w/w</span>`}</p>
    ${parts ? parts.works : ""}
    <div class="sidx-stats">
    <div><span class="k">Basket / Universe</span><span class="v">${weighted} <i>/ ${x.universe.length}</i></span></div>
    <div><span class="k">Top card weight</span><span class="v">${(top * 100).toFixed(1)}%</span></div>
    <div><span class="k">Top 5 weight</span><span class="v">${(top5 * 100).toFixed(1)}%</span></div>
    <div><span class="k">Effective holdings</span><span class="v">${eff.toFixed(1)}</span></div>
    <div><span class="k">One of each · cost</span><span class="v">${money(bv, 0)}</span></div>
    <div><span class="k">${sinceLbl(x)}</span><span class="v ${cls(lvl == null ? 0 : lvl - 100)}">${lvl == null ? "—" : pct(lvl - 100, 2)}</span></div>
    <div><span class="k">Divisor</span><span class="v">${x.divisor}</span></div>
    <div><span class="k">Re-mark</span><span class="v">MON · THU</span></div>
  </div>
  <p class="sidx-note"><b>Method.</b> One set, one index. The universe is every card in the set; the basket is the cards that trade as ungraded singles — at least ${SCREEN.enter} clean single-card sold comps in the trailing ${SCREEN.window} days to enter, ${SCREEN.stay} to stay.${holoTxt} Price-weighted on ${c.srcNote || "PriceCharting's dated ungraded sold list (eBay sales, with TCGplayer sales where PriceCharting records them)"}, never asks.${c.srcNote ? "" : " The TCGplayer shop price shown beside each card is a separate number and is not in the level."} <b>No caps.</b> The index is the cost of one copy of every card in the basket (${money(bv, 0)} today), indexed to 100 at the base month: a card's weight is its price over that sum and moves with prices, nothing is ever trimmed, and there is no rebalance — the top card is ${(top * 100).toFixed(1)}% because that is what the set is${top >= EX_AT ? `, and the ${x.sub && x.sub.EX ? x.sub.EX.name : "ex-top-card"} line above shows what the rest of the set did without it` : ""}. (The 25% single-card and 5/50 group caps used Sep 15 – Oct 12, 2026 were retired on Oct 12: a set cannot trim a Charizard the way an ETF trims a position.) Level = Σ(sold mark) ÷ divisor ${x.divisor}; entries and exits are logged divisor adjustments; reconstitution quarterly (first Monday of Jan/Apr/Jul/Oct, announced the Monday before).${rwTxt}${esc(wpTxt)}${fcTxt} ${esc(outTxt + notFirstTxt)} ${exTxt ? esc(exTxt) + " " : ""}n30 is a liquidity gate, never a volume figure (the source caps its table at ${c.rowCap || 60} rows${c.rowCapNote || ""}). ${esc(noteTxt)} Bid buttons are live eBay auctions on the exact card (verified title, soonest close with bids first, refreshed every 15 minutes) — bids, not marks. An index is a measurement, not a call. <a href="/how-prices-work">How prices work</a> · <a href="/indices">every ticker</a>.</p>`, "var(--sidx)");
  return `<div class="container"><section class="sidx" id="${x.ticker.toLowerCase()}" data-prices-updated="${last ? last.date : x.inception}"${c.classic ? " data-no-repoint" : ""}${GL ? " data-glk" : ""}${GL && wotc ? " data-wotc" : ""}${GL && ed ? ` data-wotc="${ed}"` : ""} style="--sidx:${c.theme};">
  <div class="sidx-mast cf">
    <div class="sidx-t">
      <div class="sidx-eyebrow">▮ ${c.kindPlural ? "Class Index" : "Set Index"} · ${family}</div>
      <${H} class="sidx-ttl"><span class="sidx-tk">${x.ticker}</span> <span class="sidx-dot">·</span> ${esc(c.name)}</${H}>
    </div>
    <div class="sidx-level"><div class="lv">${lvl == null ? "—" : lvl.toFixed(2)}</div>${levelLine}</div>
  </div>
  ${parts && parts.answer ? parts.answer : ""}
  <!-- SIDX:AISTRIP -->
  <div class="idx-chart" data-ticker="${x.ticker}" aria-live="polite"></div>
  ${parts ? parts.read : ""}
  ${quoteLine(x, c, h)}
  <!-- SIDX:BUY -->
  <!-- SIDX:AISEARCH -->
  <!-- SIDX:FOLLOW -->
  ${parts ? parts.tiles : ""}
  ${PRINTS[x.ticker] ? `<p class="sidx-sib">Same set, other prints — each its own index: ${PRINTS[x.ticker].filter((t) => t !== x.ticker && CONFIG[t]).map((t) => `<a href="${CONFIG[t].page}">${t} · ${esc(PRINT_LBL[t])}</a>`).join(" · ")}</p>` : ""}
  ${subs}
  ${chase}
  ${GL ? `<div class="glk-bar" role="group" aria-label="Which eBay listings the buttons open"><span class="glk-k">Buy buttons open</span><button type="button" data-mode="bin" aria-pressed="true">Buy It Now</button><button type="button" data-mode="auc" aria-pressed="false">Auctions · ending soon</button><span class="glk-n">Raw · PSA 9 · PSA 10 · TAG on every row · tap a card name for its raw-to-PSA&nbsp;10 price ladder</span></div>` : ""}
  ${rest ? `<div class="sidx-cap">Top 10 of ${rows.length} cards by weight · the full basket is one tap below the table</div>` : ""}
  <div class="sidx-tbl"><table>
    <thead><tr><th>#</th><th>Card</th><th title="a median of recent dated sales, raw">Recent sales</th><th>Weight</th><th title="clean sold comps in the trailing ${SCREEN.window} days — a gate input, not a volume figure">Sales ${SCREEN.window}D</th><th class="th-act${GL ? " g" : ""}">Watch · ${GL ? "Buy raw / graded" : "Buy"} · <span title="live eBay auction on this exact card, soonest close with bids; refreshed every 15 min">Bid</span></th></tr></thead>
    <tbody>${top10}</tbody>
  </table></div>
  ${rest ? `<details class="sidx-more"><summary><span class="sm-open">Show all ${rows.length} cards ▾</span><span class="sm-close">Hide cards 11–${rows.length} ▴</span></summary><div class="sidx-tbl"><table><tbody>${rest}</tbody></table></div></details>` : ""}
  ${how}
</section></div>`;
}
function ST_spark(ys, w, h) {
  w = w || 72; h = h || 22; var s = ys.filter((v) => v != null && isFinite(v)); if (s.length < 2) return "";
  var lo = Math.min(...s), hi = Math.max(...s), r = hi - lo || 1;
  var pts = s.map((v, i) => [(i / (s.length - 1)) * (w - 2) + 1, h - 2 - ((v - lo) / r) * (h - 4)]);
  var d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  return `<svg class="spark ${s[s.length - 1] >= s[0] ? "up" : "dn"}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>`;
}
const CSS = `<style id="sidx-css">
${PR.PR_CSS}
.sidx{margin:26px 0 0;padding:0 0 8px;font-family:var(--fb,Barlow,system-ui,sans-serif);color:var(--text,#b8cdd4);--sidx-th:var(--text-head,#e4f0f4);--sidx-dim:var(--text-dim,#7a969e);--sidx-bd:var(--border,rgba(255,255,255,.08));--sidx-bg:var(--bg2,#0c1017);--sidx-bg2:var(--bg3,#111820)}
.sidx-mast{display:grid;grid-template-columns:minmax(0,1fr) auto 220px;column-gap:40px;align-items:end;padding-bottom:12px}
.sidx-eyebrow{font-family:var(--fm,ui-monospace,monospace);font-size:10px;letter-spacing:3px;text-transform:uppercase;color:var(--sidx);margin-bottom:8px}
.sidx h2,.sidx .sidx-ttl{font-family:var(--fd,'Barlow Condensed',sans-serif);font-size:clamp(26px,3.4vw,38px);font-weight:900;text-transform:uppercase;color:var(--sidx-th);margin:0 0 8px;line-height:1.02;letter-spacing:-.3px}
.sidx-tk{color:var(--sidx-th)} .sidx-dot{color:var(--sidx)}
.sidx-sub{font-size:13px;line-height:1.55;margin:0;color:var(--sidx-dim);max-width:620px}
.sidx-sub a{color:var(--sidx)}
.sidx-cost{color:var(--sidx-th);font-weight:700}
.sidx-photo{margin:0;justify-self:center;text-align:center}
.sidx-photo .sch-cimg{width:150px!important;height:210px!important}
/* Night Crew Oct 1 (B20): the photo slot holds its final size before js/card-img.js fills it, so the mast does not jump */
.sidx-photo>[data-card-img]{display:block;width:150px;height:210px;margin:0 auto}
.sidx-photo figcaption{font-family:var(--fm,ui-monospace,monospace);font-size:9.5px;letter-spacing:1.5px;text-transform:uppercase;color:var(--sidx-dim);margin-top:10px;max-width:170px;margin-left:auto;margin-right:auto;line-height:1.5}
.sidx-photo figcaption b{color:var(--sidx)}
.sidx-level{text-align:right}
.sidx-level .lv{font-family:var(--fm,ui-monospace,monospace);font-size:44px;font-weight:700;line-height:1;color:var(--sidx-th)}
.sidx-level .lvc{font-family:var(--fm,ui-monospace,monospace);font-size:10px;color:var(--sidx-dim);margin-top:8px;line-height:1.6}
.sidx .up{color:var(--green,#00e07a)} .sidx .dn{color:var(--red,#ff2e55)} .sidx .flat{color:var(--sidx-dim)}
.sidx .idx-chart{margin-top:10px}
/* P0-C chart-first (Oct 23 2026): title left, level right, chart next; the photo moved into the priciest-card tile */
.sidx-mast.cf{grid-template-columns:minmax(0,1fr) auto;align-items:end;padding-bottom:6px}
.sidx-mast.cf .sidx-ttl{margin-bottom:0}
.sidx-mast.cf .sidx-level .pr-line{margin-top:8px;text-align:right}
.sidx .pr-tiles .pr-ti [data-card-img]{margin:0}
.sidx .ci-buy,.sidx .sv151-buy,.sidx .bstrip-wrap{max-width:none;margin:12px 0 0;padding:0}
@media(max-width:760px){.sidx .ci-buy,.sidx .sv151-buy,.sidx .bstrip-wrap{padding:0}}
.sidx [data-pr="read"]{--pr-acc:var(--sidx)}
@media(max-width:760px){.sidx-mast.cf{display:block;padding-right:0}.sidx-mast.cf .sidx-level{margin-top:10px;text-align:left}.sidx-mast.cf .sidx-level .pr-line{text-align:left}}
.sidx-stats{display:grid;grid-template-columns:repeat(8,1fr);gap:0;margin:12px 0 0;border:1px solid var(--sidx-bd);background:var(--sidx-bg)}
.sidx-stats>div{padding:12px 12px;border-right:1px solid var(--sidx-bd)} .sidx-stats>div:last-child{border-right:0}
.sidx-stats .k{display:block;font-family:var(--fm,ui-monospace,monospace);font-size:9px;letter-spacing:1.5px;text-transform:uppercase;color:var(--sidx-dim);line-height:1.4}
.sidx-stats .v{display:block;font-family:var(--fm,ui-monospace,monospace);font-size:17px;font-weight:700;color:var(--sidx-th);margin-top:6px;line-height:1.1}
.sidx-stats .v i{font-style:normal;font-size:10px;color:var(--sidx-dim)}
.sidx .chase{margin:10px 0 0;padding:12px 14px 10px;border:1px solid var(--sidx-bd);border-left:3px solid var(--sidx);background:var(--sidx-bg);border-radius:3px}
.sidx .chase .ck{font-family:var(--fm,ui-monospace,monospace);font-size:9px;letter-spacing:2px;text-transform:uppercase;color:var(--text-dim,#7a969e);margin-bottom:10px}
.sidx .chase .ck b{color:var(--sidx);font-weight:700}
.sidx .chase .cg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.sidx .chase a.cc{display:grid;grid-template-columns:44px minmax(0,1fr);grid-template-rows:auto auto auto;column-gap:10px;row-gap:2px;align-items:center;padding:9px 10px;border:1px solid var(--sidx-bd);border-radius:3px;background:rgba(255,255,255,.02);text-decoration:none;color:var(--text,#b8cdd4);min-height:64px;transition:border-color .15s,background .15s}
.sidx .chase a.cc:hover{border-color:var(--sidx);background:rgba(255,255,255,.05)}
.sidx .chase .ci{grid-row:1/4;width:44px;height:62px;display:block;overflow:hidden;border-radius:2px;background:rgba(255,255,255,.04)}
.sidx .chase .ci img{width:44px;height:62px;object-fit:cover;display:block}
.sidx .chase .cn{font-family:var(--fd,sans-serif);font-size:13px;line-height:1.15;color:var(--text-head,#e4f0f4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sidx .chase .cp{font-family:var(--fm,ui-monospace,monospace);font-size:12px;color:var(--text-head,#e4f0f4)}
.sidx .chase .cp b{font-family:var(--fd,sans-serif);font-size:16px;color:var(--sidx);font-weight:700;margin-right:6px}
.sidx .chase .cp small{font-size:9.5px;color:var(--text-dim,#7a969e)}
.sidx .chase .cgo{font-family:var(--fm,ui-monospace,monospace);font-size:9.5px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#000;background:var(--gold,#f5c800);padding:5px 9px;border-radius:2px;justify-self:start;white-space:nowrap}
.sidx .chase .cf{font-family:var(--fm,ui-monospace,monospace);font-size:9.5px;color:var(--text-dim,#7a969e);margin-top:8px;line-height:1.5}
@media(max-width:760px){.sidx .chase .cg{grid-template-columns:1fr;gap:7px}.sidx .chase a.cc{min-height:0}}
.sidx-subidx{display:flex;align-items:center;gap:8px 16px;flex-wrap:wrap;margin:10px 0 0;padding:10px 14px;border:1px solid var(--sidx-bd);border-left:3px solid var(--sidx);background:var(--sidx-bg);font-family:var(--fm,ui-monospace,monospace);font-size:11.5px;color:var(--text,#b8cdd4)}
.sidx-subidx-k{font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:var(--sidx-dim)} .sidx-subidx-k b{color:var(--sidx);letter-spacing:2px}
.sidx-subidx-lv{font-size:20px;font-weight:700;color:var(--sidx-th)}
.sidx-subidx-cards{display:flex;gap:6px;flex-wrap:wrap} .sidx-subidx-cards i{font-style:normal;background:var(--sidx-bg2);border:1px solid var(--sidx-bd);border-radius:2px;padding:3px 8px;color:var(--sidx-dim)} .sidx-subidx-cards i b{color:var(--sidx-th);margin-left:4px}
.sidx-subidx-sp .spark{width:72px;height:22px;display:block} .sidx-subidx-sp .up{color:var(--green,#00e07a)} .sidx-subidx-sp .dn{color:var(--red,#ff2e55)}
.sidx-subidx-n{flex:1 1 100%;font-size:10px;color:var(--sidx-dim);line-height:1.5}
.sidx-tbl{overflow-x:auto;margin-top:14px;border:1px solid var(--sidx-bd);background:var(--sidx-bg)}
.sidx-tbl table{width:100%;border-collapse:collapse;font-family:var(--fm,ui-monospace,monospace);font-size:12.5px}
.sidx-tbl th{font-family:var(--fm,ui-monospace,monospace);font-size:9px;letter-spacing:2px;text-transform:uppercase;color:var(--sidx-dim);text-align:right;padding:10px 12px;border-bottom:1px solid var(--sidx-bd);white-space:nowrap;font-weight:400}
.sidx-tbl th:nth-child(2),.sidx-tbl td.nm{text-align:left}
.sidx-tbl td{padding:9px 12px;border-bottom:1px solid var(--sidx-bd);text-align:right;white-space:nowrap;vertical-align:middle}
.sidx-tbl tr:last-child td{border-bottom:0}
.sidx-tbl td.rk{color:var(--sidx);font-weight:700;width:28px;text-align:left}
.sidx-tbl td.nm b{font-family:var(--fb,Barlow,sans-serif);font-weight:700;color:var(--sidx-th);font-size:13px}
.sidx-tbl td.nm small{display:block;font-size:11px;color:var(--sidx-dim)}
.sidx-tbl td.nm small .thin{color:var(--orange,#ff8c00)}
.sidx-tbl td.dim{color:var(--sidx-dim)}
.sidx-tbl td i{color:var(--sidx);font-style:normal}
.nm-cell{display:flex;align-items:center;gap:10px}.nm-cell [data-card-img]{flex:0 0 auto}
.sidx-tbl td.act{white-space:nowrap}
.sidx-tbl td.act .act-w{display:inline-grid;grid-template-columns:40px 132px 200px;gap:6px;align-items:center;justify-items:stretch;text-align:center}
.sidx-tbl td.act .act-w>*{margin:0}
.sidx-tbl td.act.g,.sidx-tbl th.th-act.g{text-align:center}
.sidx-tbl td.act .act-w.g{display:inline-flex;align-items:center;justify-content:center;gap:10px}
.sidx-tbl td.act .act-w.g .sidx-auc-slot:empty{display:none}
@media(min-width:761px){.sidx-tbl td.act .act-w.g .sidx-auc-slot{flex:0 0 auto;min-width:176px}.sidx-tbl td.act .act-w.g .sidx-auc-slot a.auc{overflow:visible;text-overflow:clip}}
.sidx-tbl td.act .act-w.g .sch-track-card{display:inline-flex;align-items:center;justify-content:center;height:40px;width:40px;padding:0;font-size:13px;line-height:1}
/* Night Crew Oct 9 (B52): the name link was a 17 px tap; padding gives it a 40 px+ target, the equal negative margin keeps the row height, and the dotted rule moves to text-decoration so it stays under the words */
.sidx-tbl td.nm a.cardlk{color:inherit;display:inline-block;padding:12px 0;margin:-12px 0;text-decoration:underline dotted var(--sidx);text-decoration-thickness:1px;text-underline-offset:3px}.sidx-tbl td.nm a.cardlk:hover{color:var(--sidx)}
/* the four grade links read as ONE segmented control (Mo, Sep 30: "not slammed on the left … not like it's a bug") */
.glk{display:inline-flex;flex-wrap:wrap;align-items:stretch;max-width:100%}
.sidx-tbl td.act .glk a.ebay{display:inline-flex;align-items:center;justify-content:center;min-width:58px;height:40px;box-sizing:border-box;padding:0 12px;margin:0 0 0 -1px;border:1px solid rgba(255,255,255,.18);border-radius:0;background:rgba(255,255,255,.02);color:var(--sidx-th);font-size:11px;letter-spacing:1px;position:relative}
.sidx-tbl td.act .glk a.ebay:first-of-type{margin-left:0;border-radius:3px 0 0 3px;background:var(--sidx);border-color:var(--sidx);color:#000}
.sidx-tbl td.act .glk a.ebay:last-of-type{border-radius:0 3px 3px 0}
.sidx-tbl td.act .glk a.ebay:hover{background:rgba(255,255,255,.1);border-color:var(--sidx);z-index:1}
.sidx-tbl td.act .glk a.ebay:first-of-type:hover{filter:brightness(1.1);background:var(--sidx)}
.glk-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:14px 0 0;font-family:var(--fm,ui-monospace,monospace);font-size:10px;color:var(--sidx-dim)}
.glk-bar .glk-k{letter-spacing:1.5px;text-transform:uppercase}
.glk-bar button{font-family:var(--fd,'Barlow Condensed',sans-serif);font-weight:700;font-size:12px;letter-spacing:1px;text-transform:uppercase;min-height:40px;padding:6px 14px;border:1px solid var(--sidx);background:transparent;color:var(--sidx-th);border-radius:2px;cursor:pointer}
.glk-bar button[aria-pressed="true"]{background:var(--sidx);color:#000}
.glk-bar .glk-n{flex:1 1 260px;line-height:1.5}
.sidx.glk-auc .glk a.ebay::after{content:" ⏱";font-size:9px}
.sidx-tbl td.act .sch-track-card{background:transparent;border:1px solid var(--border2,rgba(255,255,255,.14));color:var(--sidx-th);border-radius:2px;padding:5px 9px;cursor:pointer;font-size:12px;vertical-align:middle}
.sidx-tbl td.act a.ebay{display:inline-block;vertical-align:middle;text-align:center;font-family:var(--fd,'Barlow Condensed',sans-serif);font-weight:700;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#000;background:var(--sidx);padding:6px 11px;border-radius:2px;text-decoration:none}
.sidx-tbl td.act a.ebay:hover{filter:brightness(1.1)}
.sidx-auc-slot{display:inline-block;vertical-align:middle;min-height:1px}
.sidx-auc-slot a.auc{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:var(--fd,'Barlow Condensed',sans-serif);font-weight:700;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--sidx-th);background:var(--sidx-bg2);border:1px solid var(--sidx);padding:5px 10px;border-radius:2px;text-decoration:none}
.sidx-auc-slot a.auc small{font-family:var(--fm,ui-monospace,monospace);font-weight:400;letter-spacing:0;text-transform:none;color:var(--sidx-dim);margin-left:6px;font-size:11px}
.sidx-auc-slot a.auc:hover{background:var(--sidx);color:#000} .sidx-auc-slot a.auc:hover small{color:#000}
.sidx-more{margin-top:8px}
.sidx-more>summary{cursor:pointer;list-style:none;display:inline-flex;align-items:center;min-height:40px;font-family:var(--fd,'Barlow Condensed',sans-serif);font-weight:700;font-size:14px;letter-spacing:1.2px;text-transform:uppercase;color:var(--sidx);border:1px solid var(--sidx);border-radius:2px;padding:8px 18px;margin:6px 0 4px}
.sidx-more>summary::-webkit-details-marker{display:none}
.sidx-more>summary:hover{background:var(--sidx);color:#000}
.sidx-more .sm-close{display:none}.sidx-more[open] .sm-open{display:none}.sidx-more[open] .sm-close{display:inline}
.sidx-sib{margin:10px 0 0;font-family:var(--fm,ui-monospace,monospace);font-size:11px;color:var(--sidx-dim)}.sidx-sib a{color:var(--sidx);font-weight:700;text-decoration:none;border-bottom:1px solid var(--sidx);margin:0 2px}
/* Q-050: the follow box inside the block; doubled class + attrs outrank site-fixes.css :empty reservations sized for the old spot */
.sidx .sch-signup{max-width:none;margin:14px 0 0;padding:0}
.sidx .sch-signup.sch-signup[data-signup][data-follow]{display:block!important;min-height:62px}@media(max-width:999px){.sidx .sch-signup.sch-signup[data-signup][data-follow]{min-height:88px}}@media(max-width:899px){.sidx .sch-signup.sch-signup[data-signup][data-follow]{min-height:106px}}@media(max-width:599px){.sidx .sch-signup.sch-signup[data-signup][data-follow]{min-height:131px}}@media(max-width:428px){.sidx .sch-signup.sch-signup[data-signup][data-follow]{min-height:177px}}@media(max-width:413px){.sidx .sch-signup.sch-signup[data-signup][data-follow]{min-height:195px}}
.sidx-cap{font-family:var(--fm,ui-monospace,monospace);font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:var(--sidx-dim);margin:14px 0 6px}
.sidx-more .sidx-tbl{margin-top:0}
.sidx-note{font-size:11px;line-height:1.65;color:var(--sidx-dim);margin:14px 0 0}
.sidx-note b{color:var(--text,#b8cdd4)} .sidx-note a{color:var(--sidx)}
@media(max-width:900px){.sidx-stats{grid-template-columns:repeat(4,1fr)}.sidx-stats>div:nth-child(4){border-right:0}.sidx-stats>div:nth-child(-n+4){border-bottom:1px solid var(--sidx-bd)}}
@media(max-width:760px){.sidx-mast{display:block;position:relative;padding-right:104px}.sidx-photo{position:absolute;right:0;top:0;width:96px}.sidx-photo .sch-cimg{width:90px!important;height:126px!important}.sidx-photo>[data-card-img]{width:90px;height:126px}.sidx-photo figcaption{display:none}.sidx-level{text-align:left;margin-top:12px}.sidx-level .lv{font-size:36px}.sidx-tbl th:nth-child(5),.sidx-tbl td:nth-child(5){display:none}.sidx-tbl td.act .act-w{grid-template-columns:32px 96px 92px}.sidx-tbl td.act a.ebay,.sidx-auc-slot a.auc{padding:5px 6px;font-size:10px;letter-spacing:.5px}.sidx-auc-slot a.auc small{display:none}}
@media(max-width:760px){body .sidx-tbl td.act.g{text-align:center}body .sidx-tbl td.act .act-w.g{display:inline-flex;width:auto;justify-content:center}body .sidx-tbl td.act .glk a.ebay{flex:0 0 auto;min-width:0;height:40px;padding:0 10px;font-size:11px;letter-spacing:.5px}.glk-bar .glk-n{display:none}}
</style>`;

// Price Truth Nov 16 2026 (sweep check 9): the static /card-* pages bake the raw mark into their meta description and
// first paint. The nightly marks (TH26, SV151, SSP24, MEG25) rewrote data/cards/<tk>.json but never the shells, so 48 pages
// printed the previous mark until someone re-baked by hand (Nov 14: Umbreon ex #161 $1,075 vs $1,370 meta). Every bake now
// re-bakes that ticker's existing shells from the card file it just wrote (--keep-robots: no new URL, no robots flip).
// A failed shell bake never fails the mark: the shells keep their last bake and sweep check 9 names them.
function rebakeShells(tk) {
  const r = spawnSync(process.execPath, [path.join(ROOT, "tools/build-card-template.mjs"), "--keep-robots", `--tickers=${String(tk).toLowerCase()}`], { cwd: ROOT, encoding: "utf8" });
  if (r.status !== 0) { console.log(`${tk}: static card shells not re-baked (exit ${r.status}): ${String(r.stderr || "").trim().split("\n").pop()}`); return; }
  const n = (/wrote (\d+) static card pages/.exec(r.stdout || "") || [])[1];
  console.log(`${tk}: ${n || 0} static card shells re-baked from data/cards`);
}

// Price Truth Nov 17 2026 (Pokémon KB P70, 8 runs unchanged): the six chase pages bake every live ticker's chip into a static
// strip at the chase re-mark (~18:00Z Mon). The classic/sector marks land later (19:30Z Mon/Thu), so the baked chips sat one to
// three marks behind all week (BS1E +8.2% printed after a -15.6% mark). After every bake the chase strips are re-baked from the
// data/indices.json just written (remark-indices --strip-only: the strip only, no indices.json write; ~6 small page edits, so
// a multi-ticker run re-bakes after each ticker and the last one wins). A failed strip bake never fails the mark; the page
// script still re-reads the chips live.
function rebakeChaseStrips() {
  const r = spawnSync(process.execPath, [path.join(ROOT, "tools/remark-indices.mjs"), "--strip-only"], { cwd: ROOT, encoding: "utf8" });
  console.log(r.status === 0 ? String(r.stdout || "").trim().split("\n").pop() : `chase-page ticker strips not re-baked (exit ${r.status}): ${String(r.stderr || "").trim().split("\n").pop()}`);
}

function bake(x, c) {
  // Classic Collection reprint label (Price Truth, Nov 4 2026, KB GAPS P42): CEL21 / TH26 rows that reprint an older card on its
  // original number carry cc:true in data/indices.json (the client plain read reads it there) and say so on every surface.
  // Re-read tag (Price Truth, Nov 5 2026; tools/lib/move-guard.mjs tagReread): a mark that corrects into PriceCharting's band from
  // outside it carries reread:{prior,pc,pcMonth} and is never narrated as a move (plain read here, home movers). Prices untouched.
  const ccN = tagClassicCollection(x), rrN = tagReread(ROOT, x) + tagPtHold(ROOT, x);
  if ((ccN || rrN) && !DRY) { fs.writeFileSync(idxPath, JSON.stringify(IDX, null, 1) + "\n"); console.log(`${x.ticker}: ${ccN ? "Classic Collection labels" : ""}${ccN && rrN ? " + " : ""}${rrN ? `${rrN} re-read tag(s)` : ""} written to data/indices.json`); }
  const file = path.join(ROOT, c.page.slice(1) + ".html");
  let html = fs.readFileSync(file, "utf8");
  const S = `<!-- ${x.ticker}:START -->`, E = `<!-- ${x.ticker}:END -->`;
  const S_RE = new RegExp(`<!-- ${x.ticker}:START -->[\\s\\S]*?<!-- ${x.ticker}:END -->`);
  const outside = html.replace(S_RE, "").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<!--[\s\S]*?-->/g, "");
  const h1 = !/<h1[\s>]/i.test(outside);   // B67: no other <h1> on the page -> the index title is the h1
  let body = `${S}\n${CSS}\n${block(x, c, { h1 })}\n${E}`;
  // P0-C (Oct 23 2026): on a standalone index page the sealed/eBay strip (BUYBOX from new-sector-page / build-grails, or the
  // Bowman BUYSTRIP from build-buy-strip) moves from above the title to just under the plain read — directive §4 order. The
  // strip stays the owning tool's block (same markers, replaced in place by that tool wherever it sits); this bake only
  // moves it: it is cut from wherever it is (outside the block on the first run, inside the old block on every later run)
  // and pasted at the SIDX:BUY slot. A host page (the 30th guide, h2 block) keeps its strip where it is — audit-site §15
  // counts sections before the first eBay link and the block is that page's second section.
  const BUY_RE = /<!-- BUY(?:BOX|STRIP):START[\s\S]*?<!-- BUY(?:BOX|STRIP):END -->/;
  const buyM = h1 ? html.match(BUY_RE) : null;
  body = body.replace("<!-- SIDX:BUY -->", buyM ? buyM[0] : "");
  // Q-050 (Build Loop, Nov 26 2026; BET-20261125-1): the "Follow this set" capture (a SIGNUP block carrying data-follow,
  // owned and rewritten in place by tools/build-signup.mjs) sat 3,650-4,100 px down at 390 px, four screens under the chart.
  // Same move as the strip above: cut from wherever it sits and pasted at the SIDX:FOLLOW slot — under the plain read and the
  // buy strip, above the card tiles, the chase cards and the holdings table. Pages without a follow block are untouched.
  const FOL_RE = /<!-- SIGNUP:START[^>]*-->\s*<div class="sch-signup"[^>]*data-follow="[A-Z0-9]+"[\s\S]*?<!-- SIGNUP:END -->/;
  const folM = h1 ? html.match(FOL_RE) : null;
  body = body.replace("<!-- SIDX:FOLLOW -->", folM ? folM[0] : "");
  if (folM) html = html.replace(FOL_RE, "");
  // Q-144 (Build Loop, Dec 7 2026; Night Crew BACKLOG SIDX-AISEARCH-SLOT, AI-Search P14): the dated hobby-box sold answer (an
  // AISEARCH:SEALED block owned and rewritten in place by tools/build-aisearch.mjs) sat under the index block, ~4,275 px down
  // at 390. Same move as the two above: cut from wherever it sits and pasted at the SIDX:AISEARCH slot, under the plain read and
  // the buy strip, above the Follow box. Pages without the block are untouched.
  const AIQ_RE = /<!-- AISEARCH:SEALED:START[\s\S]*?<!-- AISEARCH:SEALED:END -->/;
  const aiqM = h1 ? html.match(AIQ_RE) : null;
  body = body.replace("<!-- SIDX:AISEARCH -->", () => (aiqM ? aiqM[0] : ""));   // function form: the block carries a literal "$"
  if (aiqM) html = html.replace(AIQ_RE, "");
  // Q-051 (Build Loop, Nov 26 2026; BET-20261126-1): the AI-arrival strip (an AISTRIP block owned and rewritten in place by
  // tools/build-ai-strip.mjs; empty for every visitor who is not an AI arrival) goes right under the title, at the SIDX:AISTRIP
  // slot. Same move as the two above. Pages without the block are untouched.
  const AIS_RE = /<!-- AISTRIP:START[\s\S]*?<!-- AISTRIP:END -->/;
  const aisM = h1 ? html.match(AIS_RE) : null;
  body = body.replace("<!-- SIDX:AISTRIP -->", () => (aisM ? aisM[0] : ""));   // function form: the block carries a literal "$" in its script
  if (aisM) html = html.replace(AIS_RE, "");
  if (html.includes(S)) {
    if (buyM) html = html.replace(BUY_RE, "");
    html = html.replace(S_RE, () => body);
  } else if (buyM) {
    html = html.replace(BUY_RE, () => body);   // first bake: the block takes the strip's place, with the strip inside it
  } else {
    const anchor = "<!-- BUYBOX:END -->";
    if (!html.includes(anchor)) throw new Error(`${c.page}: no ${anchor} anchor to place the index block after`);
    html = html.replace(anchor, anchor + "\n" + body);
  }
  if (!html.includes('src="/js/index-chart.js')) html = html.replace("</body>", '<script src="/js/index-chart.js?v=4" defer></script>\n</body>');
  if (!html.includes('src="/js/card-img.js')) html = html.replace("</body>", '<script src="/js/card-img.js?v=4" defer></script>\n</body>');
  if (!html.includes('src="/js/index-you.js')) html = html.replace("</body>", '<script src="/js/index-you.js?v=1" defer></script>\n</body>');
  if (!html.includes('src="/js/sector-auctions.js')) html = html.replace("</body>", '<script src="/js/sector-auctions.js?v=3" defer></script>\n</body>');
  if ((c.imgSub || "pokemon") === "pokemon" && !c.kindPlural) {
    if (!html.includes('src="/js/grade-links.js')) html = html.replace("</body>", '<script src="/js/grade-links.js?v=2" defer></script>\n</body>');
    // shop price + spread column (Oct 15 2026, js/shop-spread.js reads data/tcg/<tk>.json — beside the index, never in it)
    if (!html.includes('src="/js/shop-spread.js')) html = html.replace("</body>", '<script src="/js/shop-spread.js?v=9" defer></script>\n</body>');
    const bv = x.basket.reduce((a, b) => a + b.price * b.w, 0);
    writeCardFile(ROOT, x, c, x.basket.slice().sort((a, b) => b.price * b.w - a.price * a.w), imgAttr, DRY);
    if (!DRY) rebakeShells(x.ticker);
  }
  // E7 slice 2: Dataset + Organization JSON-LD, dateModified = this mark (tools/lib/index-jsonld.mjs)
  try { html = applyIndexAnswer(applyIndexLd(html, { ...x, page: x.page || c.page }), { ...x, page: x.page || c.page }); } catch (e) { console.log(`LD skipped ${c.page}: ${e.message}`); }
  if (!DRY) fs.writeFileSync(file, html);
  if (!DRY) rebakeChaseStrips();
  console.log(`${DRY ? "would bake" : "baked"} ${c.page} block: ${x.basket.length} rows`);
}

// =====================================================================================================================
// BOWMAN CLASS LADDER — the class model (Mo, Oct 23 2026). Contract: data/classes/README.md. Page: tools/build-class-ladder.mjs.
// =====================================================================================================================
const CLASS_TOP = 20;          // the publish gate reads the top 20 rows by price
const CLASS_LOG_MAX = 90;      // classLog rows kept per ticker
const CLASS_BASIS = "sold comps (PriceCharting ungraded, 90-day median; last clean sale carried when none in 90 days) · class model · 100 = the first live mark";
const CLASS_BASE_RULE = "100 on the first live mark date (the build), not the release — no release-window sold tape exists for this class";
const CLASS_RECON_BASIS = "monthly, reconstructed from PriceCharting ungraded price history for the class basket, price-weighted and uncapped, chain-linked on cards priced in both months, indexed so the first live mark reads 100; not live marks";
const ymd = (d) => new Date(d).toISOString().slice(0, 10);

// ---- offline test rig (--offline, local only — see the flag): a deterministic console and item page per path ----
function hash32(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }
function offlineConsole(slug) {
  // one row per class row of every universe file that names this console, in SportsCardsPro title form "<Player> #<code>"
  const rows = [];
  for (const tk of classTickers(ROOT)) {
    let u; try { u = readClassFile(ROOT, tk); } catch { continue; }
    const names = new Set((u.products || []).filter((p) => p && p.console === slug).map((p) => p.name));
    for (const r of classRows(u)) if (names.has(r.product)) rows.push({ path: `${slug}/${foldName(r.player).replace(/ /g, "-")}-${String(r.code).toLowerCase()}`, title: `${r.player} #${r.code}` });
  }
  return rows;
}
function offlineClassRead(slot) {
  const h = hash32(slot.path), mode = process.env.SIDX_OFFLINE_FRESH === "1" ? 9 : h % 10;   // 0-1 no tape · 2-3 carried (old sale) · 4-9 fresh 90-day marks (SIDX_OFFLINE_FRESH=1: all fresh, to exercise the go-live path)
  const base = 5 + (h % 997) * (h % 7 === 0 ? 3 : 0.25);   // $5 … ~$3,000, a long right tail like a real class
  const series = {}; for (let i = 18; i >= 1; i--) { const d = new Date(Date.parse(TODAY) - i * 30.4 * 864e5); series[d.toISOString().slice(0, 7)] = r2(base * (0.7 + ((h >> (i % 13)) & 7) / 10)); }
  if (mode < 2) return { n: 0, all: 0, price: null, last: null, series: {} };
  if (mode < 4) return { n: 0, all: 3, price: null, last: { d: ymd(Date.parse(TODAY) - (120 + (h % 400)) * 864e5), p: r2(base) }, series };
  return { n: 1 + (h % 9), all: 12, price: r2(base), last: { d: ymd(Date.parse(TODAY) - (h % 60) * 864e5), p: r2(base) }, series };
}
// PriceCharting item page → { "YYYY-MM": price } monthly ungraded history (VGPC.chart_data.used) — the series tools/uncap-indices.mjs reads
function seriesOf(html) {
  const m = html.match(/VGPC\.chart_data\s*=\s*(\{[\s\S]*?\});/); if (!m) return {};
  const out = {};
  try { for (const [ms, cents] of (JSON.parse(m[1]).used || [])) { if (!cents) continue; out[new Date(ms + 12 * 3600e3).toISOString().slice(0, 7)] = cents / 100; } } catch {}
  return out;
}
// one item-page read for a class row: 90-day clean median, the last clean sale on record, and the monthly series (same page)
async function readClassCard(slot) {
  const ck = "class:" + slot.path;
  if (READ_CACHE.has(ck)) { READ_CACHE_HIT = true; return READ_CACHE.get(ck); }
  READ_CACHE_HIT = false;
  const r = OFFLINE ? offlineClassRead(slot) : await readClassCardUncached(slot);
  READ_CACHE.set(ck, r); saveDisk(); return r;
}
async function readClassCardUncached(slot) {
  const html = await get("https://www.pricecharting.com/game/" + slot.path);
  const series = seriesOf(html);
  const pg = parsePage(html, "Raw");
  if (pg.error) return { error: pg.error, n: 0, all: 0, price: null, last: null, series };
  // re-walk the rows with titles, in memory, for the lot filter (parsePage keeps dates+prices only; titles are never stored — R17)
  const start = html.indexOf('<div class="completed-auctions-used"');
  const end = html.indexOf('<div class="completed-auctions-', start + 20);
  const body = html.slice(start, end > 0 ? end : start + 400000);
  const rows = [];
  for (const tr of body.split("<tr").slice(1)) {
    const d = tr.match(/<td class="date">\s*(\d{4}-\d{2}-\d{2})\s*<\/td>/);
    const p = tr.match(/<span class="js-price"[^>]*>\s*\$([\d,]+(?:\.\d+)?)/);
    const t = tr.match(/<td class="title">[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/);
    const tt = t ? t[1].replace(/<[^>]+>/g, " ") : null;
    if (d && p) rows.push({ d: d[1], p: parseFloat(p[1].replace(/,/g, "")), clean: !(tt && TITLE_BAD.test(tt)) });
  }
  const clean = rows.filter((r) => r.clean), win = clean.filter((r) => days(r.d) <= SCREEN.window);
  const last = clean.slice().sort((a, b) => a.d.localeCompare(b.d)).pop() || null;
  return { n: win.length, all: rows.length, tabCount: pg.tabCount, price: win.length ? r2(median(win.map((r) => r.p))) : null, last: last ? { d: last.d, p: last.p } : null, series };
}
// a null pcPath: enumerate the product's console and match the accent-folded player name (bowmanConfigs does the same fold);
// among name matches prefer the row whose #code is the row's code, then a bracketless print. Never a code-only match (G28).
async function resolveClassPath(consoleSlug, row) {
  let rows; try { rows = await consoleRows(consoleSlug); } catch (e) { console.log(`  console ${consoleSlug}: ${e.message}`); return null; }
  const want = foldName(row.player), code = String(row.code).toUpperCase();
  const cands = [];
  for (const r of rows) {
    const m = r.title.match(/^(.*?)\s+#([A-Za-z0-9\/-]+)\s*$/); if (!m) continue;
    const name = m[1].replace(/\s*\[[^\]]*\]\s*/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&#x27;/g, "'").replace(/\s+/g, " ").trim();
    if (foldName(name) !== want) continue;
    cands.push({ path: r.path, codeHit: m[2].toUpperCase() === code, bracket: /\[/.test(r.title) });
  }
  cands.sort((a, b) => (b.codeHit - a.codeHit) || (a.bracket - b.bracket));
  return cands.length ? cands[0].path : null;
}
// monthly chain (tools/uncap-indices.mjs chain/link, same math): weights 1, cards priced in both months
function classChain(cards, base, upto) {
  const months = [...new Set(cards.flatMap((c) => Object.keys(c.s)))].sort().filter((m) => m >= base && m < upto);
  if (!months.length || months[0] !== base) return null;
  const L = { [base]: 100 };
  for (let i = 1; i < months.length; i++) {
    const a = months[i - 1], m = months[i], both = cards.filter((c) => c.s[a] && c.s[m]);
    const num = both.reduce((s, c) => s + c.s[m], 0), den = both.reduce((s, c) => s + c.s[a], 0);
    L[m] = den ? L[a] * (num / den) : L[a];
  }
  return { months, L };
}
function classLink(cards, L, last) {
  const lk = cards.filter((c) => c.s[last] && c.b.price != null);
  const num = lk.reduce((s, c) => s + c.b.price, 0), den = lk.reduce((s, c) => s + c.s[last], 0);
  return den ? L[last] * (num / den) : null;
}
// sample skewness G1 and sample EXCESS kurtosis G2 of a series (null under 8 points)
function moments(xs) {
  const n = xs.length; if (n < 8) return { skew: null, kurt: null, n };
  const mu = xs.reduce((s, v) => s + v, 0) / n;
  const m2 = xs.reduce((s, v) => s + (v - mu) ** 2, 0) / n, m3 = xs.reduce((s, v) => s + (v - mu) ** 3, 0) / n, m4 = xs.reduce((s, v) => s + (v - mu) ** 4, 0) / n;
  if (!m2) return { skew: 0, kurt: 0, n };
  const g1 = m3 / m2 ** 1.5, g2 = m4 / (m2 * m2) - 3;
  const G1 = g1 * Math.sqrt(n * (n - 1)) / (n - 2), G2 = ((n + 1) * g2 + 6) * (n - 1) / ((n - 2) * (n - 3));
  return { skew: r4(G1), kurt: r4(G2), n };
}
function classStatsOf(x, c, uni, basket) {
  const priced = basket.filter((b) => !b.carried), carried = basket.filter((b) => b.carried);
  const n = uni.length, prices = basket.map((b) => b.price), cv = prices.reduce((s, p) => s + p, 0);
  const sorted = basket.slice().sort((a, b) => b.price - a.price), top = sorted[0] || null;
  const shares = cv ? prices.map((p) => p / cv) : [];
  const hhi = shares.reduce((s, w) => s + w * w, 0);
  const mo = moments(prices.filter((p) => p > 0).map((p) => Math.log(p)));
  const rel = c.releaseDate ? (Date.parse(TODAY) - Date.parse(c.releaseDate)) / (365.25 * 864e5) : null;
  const recon = Array.isArray(x.recon) && x.recon.length ? x.recon : null;
  return {
    asOf: TODAY, n, priced: priced.length, carried: carried.length, noTape: n - basket.length,
    classValue: r2(cv), median: basket.length ? r2(median(prices)) : null, mean: basket.length ? r2(cv / basket.length) : null,
    topCard: top ? { player: top.name, code: top.num, product: top.product, price: top.price, share: cv ? r4(top.price / cv) : null } : null,
    top3Share: cv ? r4(sorted.slice(0, 3).reduce((s, b) => s + b.price, 0) / cv) : null,
    effN: hhi ? r2(1 / hhi) : null,
    hit20: n ? r4(basket.filter((b) => b.price >= 20).length / n) : null, hit100: n ? r4(basket.filter((b) => b.price >= 100).length / n) : null,
    skew: mo.skew, kurt: mo.kurt, distN: mo.n,
    ageYears: rel == null ? null : r2(rel),
    retSinceFirstMonth: recon && recon[0] && recon[0].level > 0 ? { from: recon[0].month, pct: r2((100 / recon[0].level - 1) * 100) } : null,
  };
}
// ---------------- the class mark: universe (file) → resolve → read → basket → gate → (level) → classStats ----------------
async function classMark(c) {
  const u = readClassFile(ROOT, TICKER);
  if (c.fixture && !OFFLINE) { console.error(`${TICKER}: data/classes/${TICKER}-universe.json is a FIXTURE (fixture: true) — it is marked only by the --offline test rig and never reaches data/indices.json`); process.exit(2); }
  const prev = IDX[TICKER] && typeof IDX[TICKER] === "object" ? IDX[TICKER] : null;
  if (prev && prev.classStats && prev.classStats.asOf === TODAY && !has("--force")) { console.log(`${TICKER} already marked ${TODAY} — no-op`); return; }
  if (prev && Array.isArray(prev.history) && prev.history.some((h) => h.date === TODAY) && !has("--force")) { console.log(`${TICKER} already marked ${TODAY} — no-op`); return; }
  const live = !!(prev && prev.status === "live" && prev.divisor && Array.isArray(prev.history) && prev.history.length);
  const byProduct = new Map(c.products.map((p) => [p.name, p]));
  const prevUni = new Map(((prev && prev.universe) || []).map((r) => [r.key, r]));
  const prevBasket = new Map(((prev && prev.basket) || []).map((b) => [b.key, b]));
  // 1. universe: the file's firstAuto rows, one per key, with a sticky or freshly resolved PriceCharting path
  const uni = [], seen = new Set(); let dup = 0, resolved = 0, unresolved = 0;
  for (const r of classRows(u)) {
    const key = rowKey(r);
    if (seen.has(key)) { dup++; continue; }
    seen.add(key);
    const p = byProduct.get(r.product);
    if (!p) console.log(`  ${r.player} #${r.code}: product "${r.product}" is not in products[] — no console to search`);
    let pth = r.pcPath || null, how = pth ? "file" : null;
    if (!pth && prevUni.get(key) && prevUni.get(key).path) { pth = prevUni.get(key).path; how = "sticky"; }
    if (!pth && p && p.console) { pth = await resolveClassPath(p.console, r); how = pth ? "console" : null; if (pth) resolved++; }
    if (!pth) unresolved++;
    uni.push({ key, num: String(r.code), name: r.player, product: r.product, path: pth, ...(pth ? { resolved: how } : { unresolved: true, noTape: true }) });
  }
  // product release order, then code
  const prodOrder = new Map(c.products.map((p, i) => [p.name, i]));
  uni.sort((a, b) => ((prodOrder.get(a.product) ?? 99) - (prodOrder.get(b.product) ?? 99)) || numOf(a.num) - numOf(b.num) || a.name.localeCompare(b.name));
  console.log(`${TICKER}: universe ${uni.length} 1st autos from ${c.products.length} product${c.products.length === 1 ? "" : "s"} (${resolved} paths resolved on the console, ${unresolved} unresolved${dup ? `, ${dup} duplicate rows skipped` : ""})`);
  // 2. read every resolved row: fresh 90-day mark · carried last sale · no tape
  const basket = [], SERIES = new Map(); let errors = 0;
  for (let i = 0; i < uni.length; i++) {
    const r = uni[i], pb = prevBasket.get(r.key) || null;
    if (!r.path) continue;
    let rd; try { rd = await readClassCard(r); } catch (e) { rd = { error: e.message, n: 0, all: 0, price: null, last: null, series: {} }; }
    if (!READ_CACHE_HIT && !OFFLINE) await sleep(PAUSE);
    if (rd.error) errors++;
    SERIES.set(r.key, rd.series || {});
    const b = { key: r.key, num: r.num, name: r.name, product: r.product, path: r.path, w: 1, prevPrice: pb ? pb.price : null, prevAsOf: pb ? pb.asOf : null };
    let tag;
    if (rd.price != null) { Object.assign(b, { price: rd.price, asOf: TODAY, n30: rd.n, win: SCREEN.window, carried: false, basis: `sold (PriceCharting ungraded, ${SCREEN.window}d median)` }); if (rd.n < SCREEN.stay) b.thin = true; tag = `$${rd.price} (n${SCREEN.window} ${rd.n})`; }
    else if (rd.last) { Object.assign(b, { price: rd.last.p, asOf: rd.last.d, n30: 0, win: SCREEN.window, carried: true, lastSale: rd.last.d, ageDays: Math.round(days(rd.last.d)), basis: "sold (last clean ungraded sale on record, carried)" }); tag = `carried $${rd.last.p} from ${rd.last.d}`; }
    else if (rd.error && pb && pb.price != null) { Object.assign(b, { price: pb.price, asOf: pb.asOf, n30: pb.n30 || 0, win: SCREEN.window, carried: true, lastSale: pb.lastSale || pb.asOf, ageDays: Math.round(days(pb.asOf)), basis: pb.basis, readError: rd.error }); tag = `read failed (${rd.error}) — previous mark carried`; }
    else { r.noTape = true; if (rd.error) r.readError = rd.error; tag = rd.error ? `no tape (${rd.error})` : "no tape"; }
    if (b.price != null) { delete r.noTape; basket.push(b); }
    console.log(`${String(i + 1).padStart(3)}/${uni.length} ${TICKER} ${(r.name + " #" + r.num).padEnd(34)} ${tag}`);
  }
  // 3. the publish gate: universe complete AND the top 20 rows by price carry fresh marks
  const topN = basket.slice().sort((a, b) => b.price - a.price).slice(0, CLASS_TOP), stale = topN.filter((b) => b.carried);
  const complete = u.universeComplete === true;
  const gate = { checked: TODAY, universeComplete: complete, top: CLASS_TOP, topRows: topN.length, topFresh: topN.length - stale.length, missing: stale.map((b) => `${b.name} #${b.num} (${b.product})`), passed: complete && basket.length > 0 && stale.length === 0 };
  // 4. the ticker record (mirrors the sector field set; pre-activation = divisor null, no history, no level)
  const x = prev || {};
  Object.assign(x, {
    ticker: TICKER, name: c.name, set: c.set, page: CLASS_PAGE, model: "class", status: x.status === "live" ? "live" : "pre-activation",
    basis: "sold", basisLabel: CLASS_BASIS,
    screen: { ...SCREEN, standing: true, source: "PriceCharting ungraded completed sales, clean single-card rows; every 1st auto is a standing constituent" },
    cap: null, capRule: UNCAP_RULE, base: 100, inception: x.inception || null, releaseDate: c.releaseDate, universeComplete: complete,
    pcSlug: null, sources: [...new Set(c.products.map((p) => p.console).filter(Boolean))],
    divisor: x.divisor || null, divisorLog: x.divisorLog || [], capLog: x.capLog || [], screenLog: x.screenLog || [],
    universe: uni, basket, history: x.history || [],
    reconstitution: { cadence: "none — a class is a closed cohort; a universe-file change enters or exits through a logged divisor adjustment, level unchanged" },
    sub: x.sub || {}, recon: x.recon || [], baseDate: x.baseDate || null, baseRule: "first-mark",
    baseNote: x.inception ? `100 = ${mdy(x.inception)}, the day of the class's first live mark. The class released ${c.releaseDate ? mdy(c.releaseDate) : "years earlier"}; no dated sold tape covers that window, so no release-day level is claimed.` : `100 will be the day of the first live mark, not the ${c.releaseDate ? mdy(c.releaseDate) : ""} release — no dated sold tape covers the release window.`,
    reconBasis: x.reconBasis || null, rebase: x.rebase || null, releaseWindowDays: null,
    uncapped: { rule: "one copy of each priced card, weight 1; noTape rows weigh 0" },
    board: false,   // class tickers never sit on the home board, live or not (CoS, Oct 24 2026) — /bowman-classes is their surface
    products: c.products.map((p) => ({ name: p.name, release: p.release || null, console: p.console || null, codePrefix: p.codePrefix || null })),
    gate,
  });
  let note = "";
  if (live) {
    // live re-mark: exits leave at previous prices (divisor-neutral), kept rows mark, entrants join at today's level (divisor-neutral)
    const level0 = prev.history.filter((h) => h.kind !== "divisor").slice(-1)[0].level;
    const oldKeys = new Set(prevBasket.keys()), newKeys = new Set(basket.map((b) => b.key));
    const exits = [...prevBasket.values()].filter((b) => !newKeys.has(b.key)), entrants = basket.filter((b) => !oldKeys.has(b.key));
    let divisor = prev.divisor;
    if (exits.length) {
      const allPrev = [...prevBasket.values()].reduce((s, b) => s + b.price, 0), keptPrev = [...prevBasket.values()].filter((b) => newKeys.has(b.key)).reduce((s, b) => s + b.price, 0);
      const d2 = r6(divisor * (keptPrev / allPrev));
      x.divisorLog.push({ date: TODAY, before: divisor, after: d2, why: `class exit (universe file changed): ${exits.map((b) => `${b.name} #${b.num} (${b.product}) $${b.price}`).join(", ")} left at the previous marks; level ${level0} unchanged` });
      divisor = d2;
    }
    const kept = basket.filter((b) => oldKeys.has(b.key));
    const level = r2(kept.reduce((s, b) => s + b.price, 0) / divisor);
    if (entrants.length) {
      const d3 = r6(basket.reduce((s, b) => s + b.price, 0) / level);
      x.divisorLog.push({ date: TODAY, before: divisor, after: d3, why: `class entry: ${entrants.map((b) => `${b.name} #${b.num} (${b.product}) $${b.price}${b.carried ? " carried" : ""}`).join(", ")} joined at today's level ${level}; one copy of each, uncapped` });
      divisor = d3;
    }
    x.divisor = divisor;
    const carried = basket.filter((b) => b.carried).length;
    x.history.push({ date: TODAY, level, basketValue: r2(basket.reduce((s, b) => s + b.price, 0)), divisor, priced: basket.length - carried, note: [carried ? `${carried} carried` : "", entrants.length ? `${entrants.length} entered` : "", exits.length ? `${exits.length} exited` : "", uni.length - basket.length ? `${uni.length - basket.length} no tape` : ""].filter(Boolean).join(" · ") });
    x.screenLog.push({ date: TODAY, pass: basket.length, fail: uni.length - basket.length, entered: entrants.length, exited: exits.length, errors, note: "class re-mark" });
    note = `level ${level} (prev ${level0})`;
  } else if (gate.passed) {
    // GO-LIVE: 100.00 today; the monthly reconstruction is attached, indexed so today's live mark reads 100
    const cv = basket.reduce((s, b) => s + b.price, 0), divisor = r4(cv / 100);
    x.status = "live"; x.inception = TODAY; x.divisor = divisor; x.baseDate = null; x.board = false;
    x.history = [{ date: TODAY, level: 100, basketValue: r2(cv), divisor, priced: basket.filter((b) => !b.carried).length, note: `inception — first live mark; ${basket.filter((b) => b.carried).length} carried, ${uni.length - basket.length} no tape` }];
    x.divisorLog.push({ date: TODAY, before: null, after: divisor, why: `inception — class value $${r2(cv)} over ${basket.length} of ${uni.length} 1st autos (${basket.filter((b) => b.carried).length} carried, ${uni.length - basket.length} no tape); one copy of each, uncapped; 100 = this date (the first live mark), universe complete, top ${CLASS_TOP} fresh` });
    x.screenLog.push({ date: TODAY, pass: basket.length, fail: uni.length - basket.length, errors, note: "inception (class gate passed)" });
    x.baseNote = `100 = ${mdy(TODAY)}, the day of the class's first live mark. The class released ${c.releaseDate ? mdy(c.releaseDate) : "years earlier"}; no dated sold tape covers that window, so no release-day level is claimed.`;
    const cards = basket.map((b) => ({ b, s: SERIES.get(b.key) || {} })).filter((cd) => Object.keys(cd.s).length);
    const incM = TODAY.slice(0, 7), relM = c.releaseDate ? c.releaseDate.slice(0, 7) : "0000-00";
    const months = [...new Set(cards.flatMap((cd) => Object.keys(cd.s)))].sort().filter((m) => m >= relM && m < incM);
    const minCov = Math.max(3, Math.ceil(basket.length * 0.1));
    const base = months.find((m) => cards.filter((cd) => cd.s[m]).length >= minCov) || null;
    const ch = base ? classChain(cards, base, incM) : null;
    const lastM = ch ? ch.months[ch.months.length - 1] : null, lk = ch ? classLink(cards, ch.L, lastM) : null;
    if (ch && lk) {
      const f = 100 / lk;
      x.recon = ch.months.map((m) => ({ month: m, level: r2(ch.L[m] * f) }));
      x.reconBasis = CLASS_RECON_BASIS;
      x.rebase = { date: TODAY, kind: "class-inception", reconMonths: x.recon.length, reconFrom: base, baseCoverage: r4(cards.filter((cd) => cd.s[base]).length / basket.length), note: `the chain is linked to today's live marks at ${lastM} and scaled so the first live mark (${TODAY}) reads 100` };
      note = `LIVE at 100.00 · reconstruction ${x.recon.length} months from ${base}`;
    } else { x.recon = []; x.reconBasis = null; note = "LIVE at 100.00 · no reconstruction (too little monthly history)"; }
  } else {
    note = `pre-activation — gate: universe ${complete ? "complete" : "INCOMPLETE"}, top ${CLASS_TOP} fresh ${gate.topFresh}/${gate.topRows}${stale.length ? ` (carried: ${stale.slice(0, 5).map((b) => b.name).join(", ")}${stale.length > 5 ? "…" : ""})` : ""}`;
    x.screenLog.push({ date: TODAY, pass: basket.length, fail: uni.length - basket.length, errors, note: "pre-activation mark" });
  }
  x.classStats = classStatsOf(x, c, uni, basket);
  x.classLog = (x.classLog || []).filter((r) => r.date !== TODAY).concat([{ date: TODAY, status: x.status, priced: x.classStats.priced, carried: x.classStats.carried, noTape: x.classStats.noTape, classValue: x.classStats.classValue, gate: gate.passed, level: x.history.length ? x.history[x.history.length - 1].level : null }]).slice(-CLASS_LOG_MAX);
  IDX[TICKER] = x;
  const s = x.classStats;
  console.log(`${TICKER} ${TODAY}: ${note} · n ${s.n} · priced ${s.priced} · carried ${s.carried} · no tape ${s.noTape} · class value $${s.classValue} · median ${s.median == null ? "—" : "$" + s.median} · top ${s.topCard ? `${s.topCard.player} #${s.topCard.code} ${(s.topCard.share * 100).toFixed(1)}%` : "—"} · hit$20 ${s.hit20 == null ? "—" : (s.hit20 * 100).toFixed(0) + "%"} · errors ${errors}`);
  save();
}

// ---------------- main (one or more tickers: --ticker BOW26,BB26,BCB26 share every page read) ----------------
const idxPath = path.join(ROOT, "data/indices.json");
const IDX = JSON.parse(fs.readFileSync(idxPath, "utf8"));
const save = () => { if (DRY) { console.log("--dry: indices.json not written"); return; } for (const t of Object.values(IDX)) if (t && typeof t === "object") { tagClassicCollection(t); tagReread(ROOT, t); tagPtHold(ROOT, t); } IDX.updated = TODAY; fs.writeFileSync(idxPath, JSON.stringify(IDX, null, 1) + "\n"); console.log("wrote data/indices.json"); };
const ORIG = JSON.parse(JSON.stringify(IDX));   // pre-run snapshot: --rescope draws sibling rows from it, so ticker order in one run never matters
const r6 = (v) => Math.round(v * 1e6) / 1e6;

// ---------------- scope assert (iw-2026-09-30-2): a ticker with universeCount must hold exactly that many slots ----------------
function assertScope(x, c) {
  if (c.universeCount == null) return;
  if (x.universe.length !== c.universeCount) { console.error(`${x.ticker}: ASSERT FAILED — universe ${x.universe.length} ≠ ${c.universeCount} (${c.universeCountWhy || "universeCount"}); nothing written`); process.exit(3); }
  console.log(`${x.ticker}: assert ok — universe ${x.universe.length} = ${c.universeCountWhy || "universeCount"}`);
}

// a window change (30 → 90 on the WOTC Unlimited sets, Oct 6 2026) is a logged, level-neutral `--holo` step, never slipped into a mark
function assertScreen(x) {
  if (x.screen && x.screen.window && x.screen.window !== SCREEN.window) { console.error(`${x.ticker}: stored screen window ${x.screen.window}d ≠ CONFIG ${SCREEN.window}d — run --holo first`); process.exit(3); }
}

// ---------------- --holo: apply the HOLO RULE (and any CONFIG window change) to a live ticker — logged divisor adjustment, level unchanged ----------------
// Reads: every universe row when the window changes (each kept row is re-marked on the new window; non-holo rows that now clear
// the screen enter), else only the holo-tier rows outside the basket. Nothing exits — exits are a reconstitution's job.
async function holoRule(x, c) {
  const h = x.history || [], level = h.length ? h[h.length - 1].level : null;
  if (level == null) { console.error(`${x.ticker}: no history`); process.exit(3); }
  const bvBefore = basketValue(x.basket), lvlNow = r2(bvBefore / x.divisor);
  if (Math.abs(lvlNow - level) > 0.005) { console.error(`${x.ticker}: stored level ${level} ≠ Σ/divisor ${lvlNow} — refusing`); process.exit(3); }
  const isHolo = holoOf(c);
  const windowChange = !!(x.screen && x.screen.window && x.screen.window !== SCREEN.window), oldWin = x.screen && x.screen.window;
  const inB = new Map(x.basket.map((b) => [b.path, b]));
  const toRead = windowChange ? x.universe.filter((u) => !exRule(c, u)) : x.universe.filter((u) => isHolo(u) && !inB.has(u.path) && !exRule(c, u));
  // flag the holo-tier rows already in the basket (rendering + card files), a no-op on the level
  let flagged = 0; for (const b of x.basket) { const f = isHolo(b); if (f && !b.holo) { b.holo = true; flagged++; } if (!f && b.holo) { delete b.holo; flagged++; } }
  if (!toRead.length) { console.log(`${x.ticker}: holo rule already satisfied — ${x.basket.filter((b) => b.holo).length} holo-tier rows in the basket, none outside${flagged ? ` (${flagged} rows flagged)` : ""}`); return flagged > 0; }
  console.log(`${x.ticker}: ${windowChange ? `window ${oldWin}d → ${SCREEN.window}d — re-reading all ${toRead.length} universe rows` : `reading ${toRead.length} holo-tier rows outside the basket`}`);
  const reads = await readUniverse(toRead, x.ticker);
  const byPath = new Map(reads.map((r) => [r.path, r]));
  const next = [], entered = [], remarked = [], unpriced = [], errors = reads.filter((r) => r.error).length;
  for (const b of x.basket) {
    const r = byPath.get(b.path);
    if (windowChange && r && !r.error) { const m = markFor(r, isHolo(b)); if (m) { setMark(b, m, TODAY, isHolo(b)); remarked.push(b); } else { b.carried = true; b.n30 = r.clean30; } }
    next.push(b);
  }
  for (const r of reads) {
    if (inB.has(r.path) || r.error) { if (r.error && !inB.has(r.path) && isHolo(r)) unpriced.push({ ...r, why: r.error }); continue; }
    const anchor = isHolo(r);
    const b = entrantRow(r, anchor);
    if (b) { next.push(b); entered.push(b); }
    else if (anchor) unpriced.push({ ...r, why: "no clean raw sale in 365 days" });
  }
  const ex = exW(c), wBefore = new Map(x.basket.map((b) => [b.path, b.w])), weightedBefore = x.basket.filter((b) => b.w !== 0).length;
  setWeights(next, ex);
  const bv = basketValue(next), divisor = r6(bv / level), lvlAfter = r2(bv / divisor);
  if (Math.abs(lvlAfter - level) > 0.005) { console.error(`${x.ticker}: level would move ${level} → ${lvlAfter} — refusing`); process.exit(3); }
  const wChanged = next.filter((b) => wBefore.has(b.path) && wBefore.get(b.path) !== b.w);
  const nW = (bk) => bk.filter((b) => !lineOnly(b)).length, lbl = (b) => `${b.name} #${b.num}`;
  const holoIn = entered.filter((b) => b.holo), scrIn = entered.filter((b) => !b.holo);
  const parts = [`HOLO RULE (Mo, Oct 6 2026: "holos are more important than non-holos and must be in the baskets"). Holo-tier slots (printed rarity, data/kb/pokemon-rarity.json) are standing constituents: never screened out, marked on the nearest window with clean sales (${SCREEN.window} → 90 → 180 → 365 d), flagged thin under ${SCREEN.stay} sales`];
  if (windowChange) parts.push(`screen window ${oldWin}d → ${SCREEN.window}d (Mo, Oct 6: the WOTC Unlimited sets read the 90-day window of their 1st Edition siblings); ${remarked.length} kept rows re-marked on the ${SCREEN.window}-day median`);
  if (holoIn.length) parts.push(`entered as holo-tier standing constituents: ${holoIn.map((b) => `${lbl(b)} $${b.price} (${b.win === SCREEN.window ? `n${SCREEN.window} ${b.n30}` : `${b.wn} sales, ${b.win}-day median`}${b.thin ? ", thin" : ""})`).join("; ")}`);
  if (scrIn.length) parts.push(`entered on the ${SCREEN.window}-day screen: ${scrIn.map((b) => `${lbl(b)} $${b.price} (n ${b.n30})`).join("; ")}`);
  if (unpriced.length) parts.push(`holo-tier, still outside (${unpriced.map((u) => `${lbl(u)}: ${u.why}`).join("; ")})`);
  parts.push(`weights: one copy of each, uncapped (Oct 12 2026)`);
  parts.push(`universe ${x.universe.length}, weighted basket ${weightedBefore}→${nW(next)}, basket value Σpx·w $${r2(bvBefore)}→$${r2(bv)}; logged divisor adjustment ${x.divisor}→${divisor}, level ${level} unchanged`);
  x.divisorLog.push({ date: TODAY, before: x.divisor, after: divisor, why: parts.join(". ") + "." });
  x.capLog.push(...wChanged.map((b) => ({ date: TODAY, num: b.num, name: b.name, w: b.w })));
  x.screenLog = x.screenLog || [];
  x.screenLog.push({ date: TODAY, pass: next.length, fail: x.universe.length - next.length, entered: entered.length, exited: 0, errors, note: `holo rule${windowChange ? ` + window ${oldWin}→${SCREEN.window}d (full re-read)` : " (holo-tier rows read)"}` });
  x.screen = { ...SCREEN, source: x.screen && x.screen.source || "PriceCharting ungraded completed sales, clean single-card rows" };
  x.basket = next; x.divisor = divisor;
  x.holoRule = { since: TODAY, rule: "holo-tier slots are standing constituents (tools/lib/holo-tier.mjs)", rarity: c.rarity || [] };
  if (!h.some((r) => r.date === TODAY)) h.push({ date: TODAY, level, basketValue: r2(bv), divisor, priced: next.filter((b) => !b.carried).length, kind: "divisor", note: `holo rule (+${entered.length})${windowChange ? ` · ${SCREEN.window}d window` : ""}` });
  console.log(`${x.ticker} holo rule ${TODAY}: +${entered.length} (${holoIn.length} holo-tier, ${scrIn.length} screen)${unpriced.length ? ` · ${unpriced.length} holo-tier still unpriced` : ""} · basket ${inB.size}→${next.length} · divisor ${wBefore.size ? x.divisorLog[x.divisorLog.length - 1].before : "?"}→${divisor} · level ${level} unchanged · errors ${errors}`);
  return true;
}

// ---------------- --rescope: apply CONFIG scope to the stored ticker offline (no network) ----------------
// Universe = stored rows (plus, for offlineKeep tickers, rows the same console feeds to sibling tickers) that pass the
// ticker's keep predicates and are not excluded. Basket = stored rows still in the universe, plus newly in-scope rows that a
// sibling's basket already marks at or above the entry screen (same dated sold mark — nothing is re-read). Weights re-set the
// way --recon does (one copy of each, basketExclude at weight 0) when the basket changes; divisor = new Σ(mark × w) ÷ the current
// level, so the level is unchanged. Logged in divisorLog / capLog / screenLog. A no-op when nothing differs (idempotent).
function scopeKeep(c, u) {
  if (exRule(c, u)) return false;
  if (!c.offlineKeep) return true;
  return (c.sources || []).some((src) => String(u.path).startsWith(src.slug + "/") && (!src.keep || src.keep(`${u.name} #${u.num}`, u.name, u.num)));
}
// SUB-LINE RESCOPE (Price Truth Desk, Nov 9 2026 — Bowman KB G67 🔴): apply the subUniverse keep predicates to a screened
// sub-line's stored universe and basket, offline. Rows out of scope leave both; divisor = new Σ(mark) ÷ the sub's current level,
// so the sub level is unchanged (the published history is never restated). Logged in sub.divisorLog. Idempotent.
function subRescope(x, c, why) {
  const d = c.subUniverse; if (!c.offlineKeep || !d || !x.sub) return false;
  const sx = x.sub[d.key]; if (!sx || sx.kind !== "screened" || !Array.isArray(sx.universe)) return false;
  const keep = (u) => (d.sources || []).some((src) => String(u.path).startsWith(src.slug + "/") && (!src.keep || src.keep(`${u.name} #${u.num}`, u.name, u.num)));
  const uniOut = sx.universe.filter((u) => !keep(u));
  if (!uniOut.length) return false;
  const sh = sx.history || [], level = sh.length ? sh[sh.length - 1].level : null;
  if (level == null) { console.error(`${x.ticker}·${d.key}: no history — refusing to rescope the sub-line`); process.exit(3); }
  const sum = (bk) => bk.reduce((a, b) => a + (typeof b.price === "number" ? b.price : 0), 0);
  const before = sx.divisor, bvBefore = sum(sx.basket || []);
  if (Math.abs(r2(bvBefore / before) - level) > 0.005) { console.error(`${x.ticker}·${d.key}: stored level ${level} ≠ Σ/divisor ${r2(bvBefore / before)} — refusing to rescope an inconsistent sub-line`); process.exit(3); }
  const out = new Set(uniOut.map((u) => u.path));
  const exits = (sx.basket || []).filter((b) => out.has(b.path)), basket = (sx.basket || []).filter((b) => !out.has(b.path));
  if (!basket.length) { console.error(`${x.ticker}·${d.key}: rescope would empty the sub-line basket — refusing`); process.exit(3); }
  const bv = sum(basket), divisor = exits.length ? r6(bv / level) : before, lvlAfter = r2(bv / divisor);
  if (Math.abs(lvlAfter - level) > 0.005) { console.error(`${x.ticker}·${d.key}: level would move ${level} → ${lvlAfter} — refusing`); process.exit(3); }
  sx.divisorLog = sx.divisorLog || [];
  sx.divisorLog.push({ date: TODAY, before, after: divisor, why: `${why || "SCOPE CORRECTION (CONFIG)"} — sub-line ${d.key}: out of the universe: ${uniOut.map((u) => `${u.name} #${u.num}`).join("; ")} — ${exits.length ? exits.map((b) => `${b.name} #${b.num} was in the basket at $${b.price}`).join(", ") : "none was in the basket"}. universe ${sx.universe.length}→${sx.universe.length - uniOut.length}, basket ${sx.basket.length}→${basket.length}, basket value $${r2(bvBefore)}→$${r2(bv)}; ${exits.length ? "logged divisor adjustment" : "divisor unchanged"}, level ${level} unchanged.` });
  sx.universe = sx.universe.filter((u) => !out.has(u.path)); sx.basket = basket; sx.divisor = divisor;
  console.log(`${x.ticker}·${d.key} sub rescope ${TODAY}: universe −${uniOut.length} (${uniOut.map((u) => u.num).join(", ")}) · basket −${exits.length} · divisor ${before}→${divisor} · level ${level} → ${lvlAfter}`);
  return true;
}
function rescope(x, c, why) {
  if (x.status !== "live") { console.log(`${x.ticker}: ${x.status || "not live"} — nothing to rescope`); return false; }
  const h = x.history || [], level = h.length ? h[h.length - 1].level : null;
  if (level == null) { console.error(`${x.ticker}: no history — nothing to rescope`); return false; }
  const pool = new Map(x.universe.map((u) => [u.path, { num: u.num, name: u.name, path: u.path }]));
  const bpool = new Map();
  if (c.offlineKeep) for (const [t, y] of Object.entries(ORIG)) {
    if (t === x.ticker || !y || !Array.isArray(y.universe)) continue;
    const mine = (u) => (c.sources || []).some((src) => String(u.path).startsWith(src.slug + "/"));
    for (const u of y.universe) if (mine(u) && !pool.has(u.path)) pool.set(u.path, { num: u.num, name: u.name, path: u.path });
    for (const b of y.basket || []) if (mine(b) && !bpool.has(b.path)) bpool.set(b.path, b);
  }
  const uni = sortUni([...pool.values()].filter((u) => scopeKeep(c, u)));
  const uniSet = new Set(uni.map((u) => u.path)), oldUni = new Set(x.universe.map((u) => u.path));
  const uniIn = uni.filter((u) => !oldUni.has(u.path)), uniOut = x.universe.filter((u) => !uniSet.has(u.path));
  const exits = x.basket.filter((b) => !uniSet.has(b.path));
  const entrants = uniIn.filter((u) => bpool.has(u.path)).map((u) => bpool.get(u.path)).filter((b) => b.price != null && b.n30 >= SCREEN.enter).map((b) => ({ ...JSON.parse(JSON.stringify(b)), w: 1 }));
  const ex = exW(c);
  const wrongW = x.basket.filter((b) => uniSet.has(b.path) && (ex.has(String(b.num)) ? b.w !== 0 : b.w === 0));
  const subDiff = c.subUniverse && x.sub && x.sub[c.subUniverse.key] && x.sub[c.subUniverse.key].universe ? x.sub[c.subUniverse.key].universe.filter((u) => c.offlineKeep && !c.subUniverse.sources.some((src) => String(u.path).startsWith(src.slug + "/") && src.keep(`${u.name} #${u.num}`, u.name, u.num))) : [];
  // Nov 9 2026 (Price Truth, G67): a screened sub-line's rows that fall out of the CONFIG scope leave offline too — logged
  // divisor adjustment in the sub's own divisorLog, sub level unchanged (subRescope). Entries still wait for a read (--recon).
  const subChanged = subDiff.length ? subRescope(x, c, why) : false;
  if (c.syncLabels) { x.name = c.name; x.set = c.set; }   // opt-in: a retitled ticker's stored labels follow CONFIG (the hub, the home board and card search read them)
  if (!uniIn.length && !uniOut.length && !entrants.length && !exits.length && !wrongW.length) { console.log(`${x.ticker}: ${subChanged ? "main universe" : "scope"} already matches CONFIG — no change${subChanged ? " (sub-line rescoped)" : ""}`); return subChanged; }
  const before = x.divisor, bvBefore = basketValue(x.basket), lvlNow = r2(bvBefore / before);
  if (Math.abs(lvlNow - level) > 0.005) { console.error(`${x.ticker}: stored level ${level} ≠ Σ/divisor ${lvlNow} — refusing to rescope an inconsistent ticker`); process.exit(3); }
  const basket = x.basket.filter((b) => uniSet.has(b.path)).concat(entrants);
  const basketChanged = exits.length || entrants.length || wrongW.length;
  const wBefore = new Map(x.basket.map((b) => [b.path, b.w])), weightedBefore = x.basket.filter((b) => b.w !== 0).length;
  if (basketChanged) setWeights(basket, ex);
  const bv = basketValue(basket), divisor = basketChanged ? r6(bv / level) : before;
  const lvlAfter = r2(bv / divisor);
  if (Math.abs(lvlAfter - level) > 0.005) { console.error(`${x.ticker}: level would move ${level} → ${lvlAfter} — refusing`); process.exit(3); }
  const lbl = (u) => `${u.name} #${u.num}`;
  const reasons = [...new Set(uniOut.map((u) => exRule(c, u)).filter((r) => r && r.label).map((r) => r.label))];
  const wChanged = basket.filter((b) => wBefore.has(b.path) && wBefore.get(b.path) !== b.w);
  const nW = (bk) => bk.filter((b) => !lineOnly(b)).length;
  const parts = [why || "SCOPE CORRECTION (CONFIG)"];
  if (uniOut.length) parts.push(`out of the universe: ${uniOut.map(lbl).join("; ")}${reasons.length ? ` (${reasons.join("; ")})` : ""} — ${exits.length ? exits.map((b) => `${b.name} #${b.num} was in the basket at $${b.price}`).join(", ") : "none was in the basket"}`);
  if (uniIn.length) parts.push(`into the universe: ${uniIn.map((u) => `${u.name} #${u.num}`).join("; ")}${entrants.length ? ` — entered the basket at the sibling's dated mark: ${entrants.map((b) => `${b.name} #${b.num} $${b.price} (n30 ${b.n30}, marked ${b.asOf})`).join(", ")}` : " — universe only"}`);
  const zero = wChanged.filter((b) => b.w === 0);
  if (zero.length) parts.push(`weight 0, kept in the universe and on their own line: ${zero.map((b) => `${b.name} #${b.num}`).join(", ")}`);
  if (basketChanged) parts.push(`weights: one copy of each, uncapped${wChanged.filter((b) => b.w !== 0).length ? ` (weights changed: ${wChanged.filter((b) => b.w !== 0).map((b) => `${b.name} #${b.num} ${wBefore.get(b.path)}→${b.w}`).join(", ")})` : ""}`);
  parts.push(`universe ${x.universe.length}→${uni.length}, weighted basket ${weightedBefore}→${nW(basket)}, basket value Σpx·w $${r2(bvBefore)}→$${r2(bv)}; ${basketChanged ? "logged divisor adjustment" : "basket unchanged, divisor unchanged"}, level ${level} unchanged`);
  x.divisorLog.push({ date: TODAY, before, after: divisor, why: parts.join(". ") + "." });
  if (basketChanged) x.capLog.push(...wChanged.map((b) => ({ date: TODAY, num: b.num, name: b.name, w: b.w })));
  x.screenLog = x.screenLog || [];
  x.screenLog.push({ date: TODAY, pass: basket.length, fail: uni.length - basket.length, ...(basket.length > nW(basket) ? { lineOnly: basket.length - nW(basket) } : {}), entered: entrants.length, exited: exits.length, note: "rescope (CONFIG scope, no re-read)" });
  x.universe = uni; x.basket = basket; x.divisor = divisor;
  console.log(`${x.ticker} rescope ${TODAY}: universe ${oldUni.size}→${uni.length} · basket ${wBefore.size}→${basket.length} (weighted ${nW(basket)}) · divisor ${before}→${divisor} · level ${level} → ${lvlAfter}`);
  return true;
}
for (const T of String(TICKER || "").split(",").map((t) => t.trim()).filter(Boolean)) { TICKER = T; await runTicker(); }
async function runTicker() {
const c = cfg();
SCREEN = { ...BASE_SCREEN, ...(c.screen || {}) };
if (c.classTicker) {
  // class tickers (Oct 23 2026): --mark is the whole lifecycle — pre-activation reads, the gate, go-live at 100, weekly re-marks.
  // No page bake here: tools/build-class-ladder.mjs renders /bowman-classes from data/indices.json. --if-mark-day is the
  // workflow's job for classes (class-ladder.yml picks the tickers per night), so it is ignored with a note.
  if (!has("--mark")) { console.error(`${TICKER} is a class ticker — use --mark (the page is built by tools/build-class-ladder.mjs)`); process.exit(2); }
  if (has("--if-mark-day")) console.log(`${TICKER}: --if-mark-day does not apply to a class ticker — marking`);
  await classMark(c);
  return;
}
if (has("--init")) {
  if (IDX[TICKER] && IDX[TICKER].status === "live" && !has("--force")) { console.error(`${TICKER} is already live — use --mark / --recon (or --force to rebuild, which is a NEW inception)`); process.exit(2); }
  console.log(`universe: reading console(s) ${(c.sources || [{ slug: c.pcSlug }]).map((q) => q.slug).join(", ")} …`);
  const uni = await universe(c, c);
  console.log(`universe: ${uni.length} slots`);
  const reads = await readUniverse(uni, TICKER);
  const isHolo = holoOf(c);
  const basket = reads.map((r) => entrantRow(r, isHolo(r))).filter(Boolean);
  setWeights(basket, exW(c));
  const bv = basketValue(basket), divisor = r4(bv / 100);
  IDX[TICKER] = {
    ticker: TICKER, name: c.name, set: c.set, page: c.page, model: "sector", status: "live", basis: "sold", basisLabel: "sold comps (PriceCharting ungraded) · sector model · twice-weekly re-mark",
    screen: { ...SCREEN, source: "PriceCharting ungraded completed sales, clean single-card rows" }, cap: null, capRule: UNCAP_RULE, base: 100, inception: TODAY, releaseDate: c.releaseDate,
    universeComplete: true, pcSlug: c.pcSlug || null, sources: (c.sources || []).map((q) => q.slug), divisor,
    divisorLog: [{ date: TODAY, before: null, after: divisor, why: `inception — basket $${r2(bv)} over ${basket.length} of ${uni.length} slots; one copy of each, uncapped${basket.some((b) => b.holo) ? `; holo rule: ${basket.filter((b) => b.holo).length} holo-tier standing constituents, ${basket.filter((b) => b.holo && b.thin).length} thin` : ""}` }],
    capLog: [],
    screenLog: [{ date: TODAY, pass: basket.length, fail: uni.length - basket.length, errors: reads.filter((r) => r.error).length }],
    universe: uni.map((u) => ({ num: u.num, name: u.name, path: u.path })),
    basket,
    history: [{ date: TODAY, level: 100, basketValue: r2(bv), divisor, priced: basket.length, note: "inception" }],
    reconstitution: { cadence: "quarterly, first Monday of Jan/Apr/Jul/Oct, announced the Monday before", next: "2027-01-04" },
  };
  await subInit(IDX[TICKER], c);
  assertScope(IDX[TICKER], c);
  console.log(`${TICKER}: basket ${basket.length}/${uni.length} · value $${r2(bv)} · divisor ${divisor} · top ${basket.slice().sort((a, b) => b.price * b.w - a.price * a.w).slice(0, 3).map((b) => `${b.name} #${b.num} ${(b.price * b.w / bv * 100).toFixed(1)}%`).join(" · ")}`);
  save(); bake(IDX[TICKER], c);
} else if (has("--mark")) {
  const x = IDX[TICKER]; if (!x || x.status !== "live") { console.error(`${TICKER} is not live`); process.exit(2); }
  if (has("--if-mark-day")) { const dow = new Date(TODAY + "T12:00:00Z").getUTCDay(); if (dow !== 1 && dow !== 4) { console.log(`${TODAY} is not a mark day (Mon/Thu) — no-op`); return; } }
  if (x.history.some((h) => h.date === TODAY)) { console.log(`${TICKER} already marked ${TODAY} — no-op`); return; }
  rescope(x, c, "SCOPE CORRECTION (CONFIG scope applied before the mark)");   // no-op unless CONFIG changed since the last write
  assertScope(x, c);
  assertScreen(x);
  const isHolo = holoOf(c);
  let carried = 0;
  // MOVE-CONFIRMATION GUARD (CoS, Nov 3 2026 — tools/lib/move-guard.mjs; Pokémon KB P14 / P33 (4) / P40 / P41): a material
  // ≥ 50% move (or a 1st Edition mark leaving 1.2–30× its Unlimited twin) is held at the prior mark until ≥ 8 sales + PriceCharting
  // agree or the next mark reads the same value again. A held row keeps its price, so the level and the movers never see it.
  const gctx = { root: ROOT, idx: IDX, ticker: TICKER, today: TODAY, window: SCREEN.window, bv: basketValue(x.basket), log: console.log };
  let held = 0;
  for (const b of x.basket) {
    try {
      const r = await readCard(b);
      const m = markFor(r, isHolo(b));
      if (m && holdIfUnconfirmed(b, m, gctx)) held++;
      else if (m) setMark(b, m, TODAY, isHolo(b));
      else { b.prevPrice = b.price; b.prevAsOf = b.asOf; b.carried = true; carried++; b.n30 = r.clean30; }     // tail rule: no clean sale in the window (a holo: in a year) → carry the last mark, dated
    } catch (e) { b.carried = true; carried++; console.log(`${b.name} #${b.num}: ${e.message} — carried`); }
    if (!READ_CACHE_HIT) await sleep(PAUSE);
  }
  const level = levelOf(x);
  // RELEASE-WINDOW ENTRY (see header): inside the window, universe cards outside the basket that now clear the entry screen
  // join at this mark — divisor re-struck so the level is identical before and after; exits still wait for --recon.
  let entered = [];
  const winLeft = entryWindowLeft(c);
  if (winLeft) {
    const inBasket = new Set(x.basket.map((b) => b.path));
    const cands = x.universe.filter((u) => !inBasket.has(u.path) && !exRule(c, u));
    console.log(`${TICKER}: release window open (${winLeft} d left) — screening ${cands.length} universe cards outside the basket`);
    for (const u of cands) {
      try {
        const r = await readCard(u);
        const b = entrantRow({ ...u, ...r }, isHolo(u));
        if (b) { b.prevPrice = null; b.prevAsOf = null; entered.push(b); console.log(`  enters: ${u.name} #${u.num} $${b.price} (${r.clean30} clean sales in ${SCREEN.window} d)`); }
      } catch (e) { console.log(`  ${u.name} #${u.num}: ${e.message}`); }
      if (!READ_CACHE_HIT) await sleep(PAUSE);
    }
    if (entered.length) {
      const next = x.basket.concat(entered);
      setWeights(next, exW(c));
      const divisor = r4(basketValue(next) / level);
      x.divisorLog.push({ date: TODAY, before: x.divisor, after: divisor, why: `RELEASE-WINDOW ENTRY (${winLeft} d left in the ${c.entryWindowDays == null ? ENTRY_WINDOW_DAYS : c.entryWindowDays}-day window from ${c.entryWindowFrom || c.releaseDate}): ${entered.length} entered on the ${SCREEN.enter}-in-${SCREEN.window} screen — ${entered.map((b) => `${b.name} #${b.num} $${b.price}`).join(", ")}; one copy of each, uncapped; level ${level} unchanged` });
      x.screenLog = x.screenLog || [];
      x.screenLog.push({ date: TODAY, pass: next.length, fail: x.universe.length - next.length, entered: entered.length, exited: 0, note: "release window (entries only)" });
      x.basket = next; x.divisor = divisor;
    }
  }
  x.history.push({ date: TODAY, level, basketValue: r2(basketValue(x.basket)), divisor: x.divisor, priced: x.basket.length - carried, note: [carried ? `${carried} carried` : "", held ? `${held} held (move guard)` : "", entered.length ? `${entered.length} entered (release window)` : ""].filter(Boolean).join(" · ") });
  ensureEx(x, level, TODAY);
  await subMark(x, TODAY);
  console.log(`${TICKER} ${TODAY}: level ${level} (prev ${x.history[x.history.length - 2].level}) · ${carried} carried${held ? ` · ${held} held (move guard)` : ""}${entered.length ? ` · ${entered.length} entered (release window)` : ""}`);
  save(); bake(x, c);
} else if (has("--recon")) {
  const x = IDX[TICKER]; if (!x || x.status !== "live") { console.error(`${TICKER} is not live`); process.exit(2); }
  rescope(x, c, "SCOPE CORRECTION (CONFIG scope applied before the reconstitution)");   // excluded rows leave first, logged
  assertScope(x, c);
  assertScreen(x);
  // Dec 9 2026 (Deputy CoS, P1): the level is MARKED at today's prices first (as --mark does, move guard included), then the
  // membership change is struck level-neutral. The old code took `before` at the old prices, so moves since the last mark
  // vanished into the divisor. Math + tests: tools/lib/recon-math.mjs, tools/qa/recon-math.test.mjs.
  const before = levelOf(x), inBasket = new Map(x.basket.map((b) => [b.path, b]));
  const oldBasket = x.basket.map((b) => ({ path: b.path, price: b.price, w: b.w }));
  const priceNow = new Map();   // old-basket path → the price it would carry at today's mark
  const gctx = { root: ROOT, idx: IDX, ticker: TICKER, today: TODAY, window: SCREEN.window, bv: basketValue(x.basket), log: console.log };
  let held = 0;
  const isHolo = holoOf(c);
  const next = [];
  for (const u of x.universe) {
    if (exRule(c, u)) continue;
    const cur = inBasket.get(u.path), anchor = isHolo(u);
    try {
      const r = await readCard(u);
      const m = markFor(r, anchor);
      const keep = anchor ? true : cur ? r.clean30 >= SCREEN.stay : r.clean30 >= SCREEN.enter;   // holo rule: an anchor never exits on the screen
      if (keep && m) { const b = cur ? { ...cur } : { num: u.num, name: u.name, path: u.path, price: null, asOf: null, w: 1 }; if (cur && holdIfUnconfirmed(b, m, gctx)) held++; else setMark(b, m, TODAY, anchor); if (!cur) { b.prevPrice = null; b.prevAsOf = null; } else priceNow.set(u.path, b.price); next.push(b); }
      else if (!keep && cur && m) { const t = { ...cur }; priceNow.set(u.path, holdIfUnconfirmed(t, m, gctx) ? cur.price : m.price); }   // an exit is still marked at today's read before it leaves
      else if (keep && cur) next.push({ ...cur, n30: r.clean30, carried: true });
    } catch (e) { if (cur) next.push({ ...cur, carried: true }); console.log(`${u.name} #${u.num}: ${e.message}`); }
    if (!READ_CACHE_HIT) await sleep(PAUSE);
  }
  setWeights(next, exW(c));
  const strike = reconStrike({ oldBasket, oldDivisor: x.divisor, priceNow, next });
  const bvNew = strike.bvNew, divisor = strike.divisor, marked = strike.levelMarked;   // level moves with prices; membership is level-neutral
  const entered = next.filter((b) => !inBasket.has(b.path)).length, exited = x.basket.filter((b) => !next.some((n) => n.path === b.path)).length;
  x.divisorLog.push({ date: TODAY, before: x.divisor, after: divisor, why: `reconstitution — ${entered} entered, ${exited} exited; one copy of each, uncapped; level marked ${before} → ${marked} at today's prices${held ? ` (${held} held, move guard)` : ""}, membership level-neutral` });
  x.screenLog.push({ date: TODAY, pass: next.length, fail: x.universe.length - next.length, entered, exited });
  x.basket = next; x.divisor = divisor;
  const carriedN = next.filter((b) => b.carried).length;
  x.history.push({ date: TODAY, level: marked, basketValue: r2(bvNew), divisor, priced: next.length - carriedN, kind: "divisor", note: [`reconstitution (+${entered}/−${exited})`, carriedN ? `${carriedN} carried` : "", held ? `${held} held (move guard)` : ""].filter(Boolean).join(" · ") });
  await subMark(x, TODAY);
  console.log(`${TICKER} reconstitution ${TODAY}: ${next.length} in basket (+${entered}/−${exited}) · divisor ${x.divisor} · level ${before} → ${marked} (prices), membership level-neutral`);
  save(); bake(x, c);
} else if (has("--holo")) {
  const x = IDX[TICKER]; if (!x || x.status !== "live") { console.error(`${TICKER} is not live`); process.exit(2); }
  rescope(x, c, "SCOPE CORRECTION (CONFIG scope applied before the holo rule)");
  assertScope(x, c);
  const changed = await holoRule(x, c);
  if (changed) save();
  bake(x, c);
} else if (has("--rescope")) {
  const x = IDX[TICKER]; if (!x || x.status !== "live") { console.error(`${TICKER} is not live`); process.exit(2); }
  const nm = x.name, st = x.set;
  const changed = rescope(x, c, opt("--why", null));
  assertScope(x, c);
  if (changed || nm !== x.name || st !== x.set) save();
  bake(x, c);
} else if (has("--bake")) {
  const x = IDX[TICKER]; if (!x) { console.error(`${TICKER} not in indices.json`); process.exit(2); }
  if (x.status !== "live") { console.log(`${TICKER} is ${x.status || "not live"} — nothing to bake (the pre shell is hand-built; --init makes it live)`); }
  else { assertScope(x, c); bake(x, c); }
} else { console.error("one of --init | --mark | --recon | --holo | --rescope | --bake"); process.exit(2); }
}
