#!/usr/bin/env node
// Goal League Season 2 scorer — EXPECTED DOLLARS (v1). Commissioner, 2026-12-05.
// Rules: Project claude/goal-league/SEASON-2.md ("The one score: expected dollars") + RULES.md. Registry: data/goal-league.json.
//
// SCORE (per agent, per 14-day round)
//   expected$ = Σ over owned pages of (attributed clicks in the round × page value × EPN_RATE × CLICK_TO_SALE)
//   attributed clicks = page outbound clicks on round days the page was owned − baselinePerDay × those days.
//   EPN_RATE 3% (trading cards) · CLICK_TO_SALE 5% prior (SEASON-2; re-set each round from the trailing EPN read: --cts).
//   Real EPN dollars by custom ID replace this estimate whenever Mo's export covers the round (read by hand into STANDINGS).
//
// CLICKS — DAILY, FROM SEVERAL SNAPSHOTS
//   ga4-latest.json carries pageClicksDaily7 (page × date × event, the 7 days ending `day`). One snapshot cannot cover a
//   14-day round, so pass every snapshot you have (--ga4 a.json --ga4 b.json …, e.g. `git show <sha>:data/ga4-latest.json`
//   from the price-data branch). Rows are merged by (page, date, event); a later snapshot wins for the same key.
//   Round days with no row in any snapshot are listed as MISSING DAYS — never read as zero clicks.
//   OUTBOUND event set = the S1 scorer's (score.mjs).
//
// PAGE VALUE — THE LINK → ITEM-MEDIAN MAP (v1, page-level)
//   GA4 does not split clicks by link (no item dimension in the snapshot), so a click is valued at the page's
//   MEDIAN LINKED-ITEM PRICE: for every eBay anchor on the page (href on ebay.com with campid), the last dollar figure
//   printed before it inside the same row/block (≤ 700 chars back, stopping at the previous eBay anchor) is the item's
//   price; per-unit figures ("a pack", "an auto", "/pack") are skipped; links with no figure are counted but unvalued.
//   Page value = median of the valued links. A page with no valued link scores clicks × $0 and is flagged NO VALUE.
//   This is the v1 the SEASON-2 file asked for ("a link → item-median map"); a per-link map needs GA4 `item` on clicks.
//
// BOT CLEANING — unchanged from S1: a page whose bot-country sessions are ≥ 50% of its sessions AND whose clicks7
//   exceed its clean sessions7 is flagged and excluded (read on the newest snapshot).
//
// USAGE
//   node tools/goal-league/score-s2.mjs --round 2026-12-01..2026-12-14 --ga4 <snap.json> [--ga4 <snap2.json> …]
//        [--registry data/goal-league.json] [--root .] [--cts 0.05] [--json] [--values]
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const all = (k) => args.flatMap((a, i) => (a === k ? [args[i + 1]] : []));
const has = (k) => args.includes(k);

const OUTBOUND = new Set(["click", "buystrip_click", "buybox_click", "chase_click", "grade_click", "shop_click", "fanatics_click", "search_miss_click"]);
const EPN_RATE = 0.03;
const CTS = Number(opt("--cts", "0.05"));
const root = opt("--root", ".");
const reg = JSON.parse(fs.readFileSync(path.join(root, opt("--registry", "data/goal-league.json")), "utf8"));
const [rStart, rEnd] = (opt("--round", "2026-12-01..2026-12-14")).split("..");
const snaps = all("--ga4").map((f) => JSON.parse(fs.readFileSync(f, "utf8"))).sort((a, b) => (a.day < b.day ? -1 : 1));
if (!snaps.length) { console.error("need at least one --ga4 snapshot"); process.exit(2); }

const ymd = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
const days = []; for (let t = Date.parse(rStart + "T00:00:00Z"); t <= Date.parse(rEnd + "T00:00:00Z"); t += 864e5) days.push(new Date(t).toISOString().slice(0, 10));

// merged daily clicks: key page|date -> clicks; covered dates
const daily = new Map(); const covered = new Set();
for (const s of snaps) {
  const end = s.day; const start = new Date(Date.parse(end + "T00:00:00Z") - 6 * 864e5).toISOString().slice(0, 10);
  for (const d of days) if (d >= start && d <= end) covered.add(d);
  const fresh = new Map();
  for (const r of s.reports?.pageClicksDaily7?.rows || []) {
    if (!OUTBOUND.has(r.eventName)) continue;
    const k = `${r.pagePath}|${ymd(r.date)}`; fresh.set(k, (fresh.get(k) || 0) + r.eventCount);
  }
  // a later snapshot owns every date in its window: clear older values for those dates, then set
  for (const k of [...daily.keys()]) { const d = k.split("|")[1]; if (d >= start && d <= end) daily.delete(k); }
  for (const [k, v] of fresh) daily.set(k, v);
}
const missing = days.filter((d) => !covered.has(d) && d <= snaps.at(-1).day);
const future = days.filter((d) => d > snaps.at(-1).day);

// bot flag on newest snapshot
const newest = snaps.at(-1);
const bots = new Set((newest.summary?.bots?.suspects || []).map((b) => b.country || b));
const sess = new Map(), botSess = new Map(), clicks7 = new Map();
for (const r of newest.reports?.pageCountry7?.rows || []) { sess.set(r.pagePath, (sess.get(r.pagePath) || 0) + r.sessions); if (bots.has(r.country)) botSess.set(r.pagePath, (botSess.get(r.pagePath) || 0) + r.sessions); }
for (const r of newest.reports?.pageClicks7?.rows || []) if (OUTBOUND.has(r.eventName)) clicks7.set(r.pagePath, (clicks7.get(r.pagePath) || 0) + r.eventCount);

// page value from the built HTML
const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function pageValue(p) {
  const f = path.join(root, (p.path === "/" ? "/index" : p.path) + ".html");
  if (!fs.existsSync(f)) return { value: null, links: 0, valued: 0, note: "no file" };
  const h = fs.readFileSync(f, "utf8");
  const re = /<a\b[^>]*href="https:\/\/www\.ebay\.com[^"]*campid=[^"]*"/g;
  const prices = []; let links = 0, prevEnd = 0, m;
  while ((m = re.exec(h))) {
    links++;
    const win = h.slice(Math.max(prevEnd, m.index - 700), m.index).replace(/<[^>]+>/g, " ");
    prevEnd = m.index + m[0].length;
    const figs = [...win.matchAll(/\$\s?([\d,]+(?:\.\d{1,2})?)(?!\d)(\s*(?:a|an|per|\/)\s*(?:pack|auto|card|box)\b)?/gi)].filter((x) => !x[2]);
    if (figs.length) { const v = Number(figs.at(-1)[1].replace(/,/g, "")); if (v > 0) prices.push(v); }
  }
  return { value: median(prices), links, valued: prices.length };
}

const out = {}; const pages = [];
for (const a of reg.agents) out[a] = { pages: 0, clicks: 0, baseline: 0, attributed: 0, expected: 0, flagged: [], novalue: [] };
for (const p of reg.pages) {
  const o = out[p.owner]; if (!o) continue; o.pages++;
  const owned = days.filter((d) => d >= p.claimedAt && covered.has(d));
  const c = owned.reduce((s, d) => s + (daily.get(`${p.path}|${d}`) || 0), 0);
  const base = (p.baselinePerDay || 0) * owned.length;
  const s7 = sess.get(p.path) || 0, b7 = botSess.get(p.path) || 0, k7 = clicks7.get(p.path) || 0;
  const flagged = s7 > 0 && b7 / s7 >= 0.5 && k7 > s7 - b7;
  const pv = pageValue(p);
  const att = flagged ? 0 : c - base;
  const exp = att * (pv.value || 0) * EPN_RATE * CTS;
  if (flagged) o.flagged.push(p.path); else { o.clicks += c; o.baseline += base; o.attributed += att; o.expected += exp; }
  if (pv.value == null) o.novalue.push(p.path);
  pages.push({ owner: p.owner, path: p.path, ownedDays: owned.length, clicks: c, baseline: +base.toFixed(2), value: pv.value, links: pv.links, valued: pv.valued, expected: +exp.toFixed(4), flagged });
}

if (has("--json")) { console.log(JSON.stringify({ round: [rStart, rEnd], snapshots: snaps.map((s) => s.day), missing, future, cts: CTS, epnRate: EPN_RATE, agents: out, pages }, null, 2)); process.exit(0); }
console.log(`Goal League S2 expected dollars — round ${rStart}..${rEnd} · snapshots ${snaps.map((s) => s.day).join(", ")} · EPN ${EPN_RATE * 100}% × click-to-sale ${CTS * 100}%`);
console.log(`days read ${days.filter((d) => covered.has(d)).length}/${days.length}${missing.length ? " · MISSING " + missing.join(",") : ""}${future.length ? " · not yet " + future.length + " d" : ""} · bot countries ${[...bots].join(", ") || "none"}`);
console.log("agent       pages  clicks  baseline  attributed  expected$  flagged/novalue");
for (const [a, o] of Object.entries(out)) console.log(`${a.padEnd(11)} ${String(o.pages).padStart(5)} ${String(o.clicks).padStart(7)} ${o.baseline.toFixed(2).padStart(9)} ${o.attributed.toFixed(2).padStart(11)} ${o.expected.toFixed(4).padStart(10)}  ${o.flagged.length}/${o.novalue.length}`);
if (has("--values")) for (const p of pages) console.log(`  ${p.owner.padEnd(10)} ${p.path.padEnd(48)} value ${p.value == null ? "NONE" : "$" + p.value.toFixed(2)} (${p.valued}/${p.links} links) clicks ${p.clicks} base ${p.baseline} exp $${p.expected}${p.flagged ? " FLAGGED" : ""}`);
