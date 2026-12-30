#!/usr/bin/env node
// tools/price-engine/auctions-feed.mjs — the Auction Desk SNAPSHOT (Oct 23 2026, the eBay budget fix).
//
// /api/auctions used to fan out 105 Browse calls on every CDN miss in every edge region — the whole 5k/day keyset
// quota on a busy day, and the homepage tile went dark at 16:37 PT on "eBay 429". Now the Action (auctions.yml, every
// 3 h) asks the function for a fresh answer (one card per call since Dec 30 2026, see fanOut) and commits it as data/feed/auctions-latest.json; the function serves
// that snapshot (filtered to auctions still live) while it is fresh, in every region, for zero calls, and only fans out
// live when the snapshot has aged out and the budget allows (api/_lib/ebay-budget.js).
//
// Feed hygiene (R17/R19): listing titles and seller usernames are stripped before the write — the function fills the
// card's own label into the title slot when it serves a snapshot row. Never written when the answer is not a live
// fan-out, when it tripped on a 429 with nothing verified, or when more than half the cards errored: the previous
// snapshot stays, exactly like deals.yml.
//
//   node tools/price-engine/auctions-feed.mjs --out data/feed/auctions-latest.json
//   node tools/price-engine/auctions-feed.mjs --dry

import fs from "node:fs";
import path from "node:path";
import { lateUrl, lateTagged } from "../../api/_lib/epn-link.js";

const SITE = (process.env.SITE_URL || "https://www.shopcardhub.com").replace(/\/$/, "");
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const OUT = arg("--out", "data/feed/auctions-latest.json");
const DRY = args.includes("--dry");

// One card per call (Dec 30 2026, the Cloudflare move). On Vercel one ?fresh=1 call fanned out all 105 Browse fetches
// inside a single invocation. A Cloudflare Worker on the free plan may make 50 outbound fetches per request: the same
// call died with "error code: 1101" after spending about 50 Browse calls, every run. /api/auctions already answers
// ?card=<id>, so the fan-out happens here instead: one call per tracked card, a few at a time, merged into the same
// answer shape the single call gave. Same Browse spend as before (one per card), same budget floor (checked per call).
const TOOL = { Accept: "application/json", "x-shopcardhub-client": "tool" };
const CONCURRENCY = 4;

async function getJSON(u) {
  const r = await fetch(u, { headers: TOOL });
  if (!r.ok) throw new Error(`${u.replace(SITE, "")} -> HTTP ${r.status}`);
  return r.json();
}

// the same card list api/auctions.js builds: eBay-sourced watchlist cards + the desk-only cards
async function trackedIds() {
  const [wl, desk] = await Promise.all([getJSON(`${SITE}/data/watchlist.json`), getJSON(`${SITE}/data/auction-desk.json`).catch(() => null)]);
  const ids = ((wl && wl.cards) || []).filter((c) => c && c.source === "ebay" && c.id && c.query).map((c) => c.id)
    .concat(((desk && desk.cards) || []).filter((c) => c && c.id && c.query).map((c) => c.id));
  return [...new Set(ids)];
}

async function fanOut() {
  const ids = await trackedIds();
  const out = new Array(ids.length);
  let stop = null;   // a budget "no" or an eBay 429/5xx ends the run: no more calls into the wall
  let next = 0;
  async function worker() {
    while (next < ids.length && !stop) {
      const i = next++;
      try {
        const d = await getJSON(`${SITE}/api/auctions?card=${encodeURIComponent(ids[i])}&fresh=1&t=${Date.now()}`);
        out[i] = d;
        if (d.source !== "live") stop = { kind: "budget", d };
        else if (d.tripped) stop = { kind: "tripped", d };
      } catch (e) { out[i] = { failed: String(e.message || e).slice(0, 120) }; }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  const live = out.filter((d) => d && d.source === "live");
  const last = live[live.length - 1] || null;
  if (stop && stop.kind === "budget") return { ...stop.d, cards: [], rows: [] };   // "not live": main() leaves the old snapshot
  const cards = ids.map((id, i) => {
    const d = out[i];
    if (d && d.source === "live" && d.cards && d.cards[0]) return d.cards[0];
    return { id, label: id, error: d && d.failed ? d.failed : stop ? `skipped after ${stop.d.tripped}` : "no answer" };
  });
  return {
    generated: new Date().toISOString(), source: "live",
    basis: last && last.basis, markDay: last && last.markDay, customId: (last && last.customId) || "auctions",
    cards, rows: live.flatMap((d) => d.rows || []).sort((x, y) => new Date(x.endDate) - new Date(y.endDate)),
    quota: last && last.quota, tripped: stop && stop.kind === "tripped" ? stop.d.tripped : null,
  };
}

async function main() {
  const d = await fanOut();
  const cards = Array.isArray(d.cards) ? d.cards : [];
  const errored = cards.filter((c) => c.error).length;
  const summary = { source: d.source, generated: d.generated, cards: cards.length, errored, tripped: d.tripped || null, rows: (d.rows || []).length, verifiedCards: cards.filter((c) => c.verified > 0).length, quota: d.quota || null, note: d.note || null };
  console.log(JSON.stringify(summary));
  // Budget says no (source "empty"/"snapshot" with the quota in the body): that is the ledger working, not a failure —
  // exit 0 with a notice so the Action does not mail a red run every time the day's quota is spent before this slot.
  if (d.source !== "live") { console.warn(`::warning::answer was "${d.source}", not a live fan-out (${d.note || "budget"}); snapshot NOT written, previous one stays`); process.exit(0); }
  if (!cards.length || errored > cards.length / 2 || (d.tripped && !(d.rows || []).length)) { console.error(`::error::${errored}/${cards.length} cards errored${d.tripped ? " (" + d.tripped + ")" : ""}; snapshot NOT written`); process.exit(1); }
  const rows = (d.rows || []).map(({ title: _t, seller, ...row }) => ({ ...row, url: lateUrl(row.url, d.customId || "auctions"), seller: seller ? { feedbackPct: seller.feedbackPct ?? null, feedbackScore: seller.feedbackScore ?? null } : null }));
  const feed = {
    _comment: "GENERATED by tools/price-engine/auctions-feed.mjs from /api/auctions (live fan-out) — verified live eBay auctions for every tracked card, with the nightly ask-basis mark and watched hammers beside each. No listing titles or seller names (R17). /api/auctions serves this while fresh and drops ended rows itself.",
    generated: d.generated, day: String(d.generated || "").slice(0, 10), source: "snapshot",
    basis: d.basis, markDay: d.markDay || null, customId: d.customId || "auctions",
    affiliateTagged: lateTagged(rows), linkTag: "click-time",   // no finished EPN link in a public file (api/_lib/epn-link.js)
    cards: cards.map((c) => ({ id: c.id, label: c.label, mark: c.mark ?? null, hammerMedian: c.hammerMedian ?? null, scanned: c.scanned ?? 0, verified: c.verified ?? 0, rejected: c.rejected ?? 0, error: c.error || null })),
    count: rows.length, underMark: rows.filter((x) => x.vsMark != null && x.vsMark < 0).length,
    quota: d.quota || null, rows,
  };
  if (DRY) { console.log("--dry: not written"); return; }
  fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
  fs.writeFileSync(path.resolve(OUT), JSON.stringify(feed, null, 1));
  console.log(`wrote ${OUT} (${rows.length} rows, ${feed.cards.length} cards, ${errored} errored)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
