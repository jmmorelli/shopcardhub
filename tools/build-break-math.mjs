#!/usr/bin/env node
// build-break-math.mjs — PLAYER BREAK MATH on a Bowman cohort page (Sep 30 2026, idea #45; Mo: "do it, i approve").
//
// A player break sells one prospect's slot in a case: the buyer gets every card of that player the case yields.
// What the slot is worth in autographs is arithmetic we already have the inputs for:
//   expected autos of player P per case, by parallel  = packs per case / (pack odds x checklist size)
//   value of each                                    = P's base-auto sold mark x the tier multiple (data/tiers.json)
// Assumptions, printed on the page: every player on the checklist is seeded equally (Topps publishes no per-player
// odds); unnumbered-to-/35 parallels are counted at 1x base (a floor — they sell above base); /99-/5 use the BOW26
// serial tier ladder's pooled multiples; SuperFractors and non-auto cards are left out. The figure is an expected
// value, not a price and not a mark (R20): no spot price is shown, and nothing here tells anyone to buy.
// Links: guarded eBay searches for that player's break spots (auctions included), customid <tk>-break-<slug>, shown
// only where production /api/comps finds >= 3 spot listings naming the player (--links file from the desk's check).
// Usage: node tools/build-break-math.mjs --ticker BCB26 [--top 15] [--links links.json] [--dry] [--css-only]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ebaySearchUrl, SACAT_SPORTS, assertClean } from "./lib/epn.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const TK = opt("--ticker", "BCB26"), TOP = +opt("--top", 15), DRY = args.includes("--dry");
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const IDX = J("data/indices.json"), ODDS = J("data/break-odds.json")[TK], TIERS = (J("data/tiers.json").BOW26 || {}).tiers || {};
if (!ODDS) throw new Error("no odds for " + TK);
const LINKS = opt("--links") ? JSON.parse(fs.readFileSync(opt("--links"), "utf8")) : null;
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const usd = (x) => "$" + x.toFixed(2);
const mdy = (d) => { const p = String(d).slice(0, 10).split("-"); return `${p[1]}/${p[2]}/${p[0].slice(2)}`; };
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const packs = ODDS.packsPerBox * ODDS.boxesPerCase, N = ODDS.checklist;
const perPlayer = {}; let autos = 0;
for (const o of ODDS.odds) { if (o.tier === "1") continue; const e = packs / o.packs / N; perPlayer[o.tier] = (perPlayer[o.tier] || 0) + e; autos += e; }
const mult = (t) => (t === "base" || t === "numbered-high") ? 1 : (TIERS[t] && TIERS[t].mult) || 1;
const evMult = Object.entries(perPlayer).reduce((a, [t, e]) => a + e * mult(t), 0);   // expected auto value per case, in units of the player's base mark
const casesPerAuto = 1 / autos;
// Hits per player per case are Poisson(autos): P(no auto of him) = e^-(autos x cases). Tail = /50 or scarcer.
const tail = ["50", "25", "10", "5"].reduce((a, k) => a + (perPlayer[k] || 0), 0);
const p0 = (c) => Math.exp(-autos * c), pTail = (c) => 1 - Math.exp(-tail * c);
const tailShare = ["50", "25", "10", "5"].reduce((a, k) => a + (perPlayer[k] || 0) * mult(k), 0) / evMult;
const pct = (x) => (x * 100 < 10 ? (x * 100).toFixed(1) : Math.round(x * 100)) + "%";
const TODAY = process.env.BREAKS_TODAY || new Date().toISOString().slice(0, 10);
const until = ODDS.releaseDate ? new Date(Date.parse(ODDS.releaseDate) + (ODDS.windowDays || 30) * 864e5).toISOString().slice(0, 10) : null;
const inWindow = !until || TODAY <= until;

const x = IDX[TK];
// Oct 6 2026 (Mo: "track [Chrome Sapphire] as an index … per our bowman rules"): a `pre` ticker has no sold marks yet, so the
// table lists the odds sheet's 1st-flagged players from ODDS.players with "No verified sale yet" — never another product's
// mark as a stand-in (R18/R20). Products other than BCB26 name their auto line, case size and floor in data/break-odds.json.
const AUTO_RE = new RegExp(ODDS.autoPrefix || "^CPA", "i"), AUTO_LABEL = ODDS.autoLabel || "Chrome Prospect Autographs";
let rows = (x.basket || []).filter((b) => AUTO_RE.test(b.num) && b.price > 0).sort((a, b) => b.price - a.price).slice(0, TOP);
const PRE = !rows.length && Array.isArray(ODDS.players);
if (PRE) rows = ODDS.players.map((p) => ({ name: p.name, num: p.num, price: 0, asOf: "" }));
const asOf = rows.reduce((a, b) => (b.asOf > a ? b.asOf : a), "");
const trAll = rows.map((b) => {
  const ok = inWindow && (!LINKS || (LINKS[b.name] || 0) >= 3);
  const url = ok ? assertClean(ebaySearchUrl({ q: `${b.name} ${ODDS.breakQuery}`, customid: `${TK.toLowerCase()}-break-${slug(b.name)}`, sacat: SACAT_SPORTS, bin: false })) : null;
  const mk = b.price > 0 ? `<span class="roi-price">${usd(b.price)}</span><small>sold mark · ${mdy(b.asOf)}</small>` : `<span class="bm-na">No verified sale yet</span>`;
  const ev = b.price > 0 ? `<b>${usd(b.price * evMult)}</b><small>autos per case, expected</small>` : `<b>${autos.toFixed(2)}</b><small>autos per case, expected</small>`;
  return `<tr><td class="bm-n"><b>${esc(b.name)}</b><small>${esc(b.num)}</small></td><td>${mk}</td><td class="bm-ev">${ev}</td><td class="act">${url ? `<a class="auc" href="${url}" target="_blank" rel="sponsored nofollow noopener" data-evt="break_click" data-break-until="${until || ""}">Break spots →</a>` : `<span class="bm-na">${inWindow ? "few spots listed" : "break window closed"}</span>`}</td></tr>`;
});
// PRE: every row would read the same odds, so the table lists only players whose break spots are live; the rest are named in one line.
const tr = (PRE ? trAll.filter((r) => r.includes('class="auc"')) : trAll).join("\n");
const preLine = PRE ? `<p>The ${rows.length} players: ${rows.map((b) => esc(b.name)).join(", ").replace(/\.$/, "")}. ${tr ? "Players with live break spots are listed below." : "No player has three or more live break spots yet; per-player links appear here when one does."}</p>` : "";
const all = assertClean(ebaySearchUrl({ q: ODDS.breakQuery.replace(/ break$/, " player break"), customid: `${TK.toLowerCase()}-break-all`, sacat: SACAT_SPORTS, bin: false }));
const t = (k) => (TIERS[k] && TIERS[k].mult ? TIERS[k].mult.toFixed(1) + "×" : "1×");

// The look (Cupertino run 32, Dec 1 2026; DESIGN-SYSTEM.md "The break math"). --css-only re-prints only this style in the page's
// existing block, so a look change never re-marks the figures.
const CSS = `<style id="bm-css">
.bm{width:min(1012px,calc(100% - 48px));margin:48px auto 0;box-sizing:border-box;overflow:hidden;border-radius:18px;background:var(--ds-surface-1,#161617);padding:40px;font-family:var(--ds-font,system-ui,sans-serif);color:var(--text,#d2d2d7);--h:var(--text-head,#f5f5f7);--d:var(--text-dim,#a1a1a6);--l:var(--border2,rgba(255,255,255,.12))}
.bm-eyebrow,.bm th,.bm small,.bm-na,.bm-odds span,.bm-f{font-size:12px;line-height:1.33;color:var(--d)}
.bm-eyebrow,.bm th{font-weight:600}
.bm h2{font-weight:600;font-size:var(--ds-fs-tile,24px);line-height:1.17;font-family:inherit;letter-spacing:0;text-transform:none;color:var(--h);margin:8px 0 16px}
.bm p{font-size:17px;line-height:1.47;margin:0 0 24px;max-width:42em}
.bm b{font-weight:600;color:var(--h)}
.bm-wrap{overflow-x:auto}
.bm table{width:100%;border-collapse:collapse;font-size:14px}
.bm th{font-size:12px!important;letter-spacing:0;text-transform:none;text-align:left;padding:0 16px 12px 0;border-bottom:1px solid var(--l)}
.bm td{padding:16px 16px 16px 0;border-bottom:1px solid var(--border,rgba(255,255,255,.08));vertical-align:top}
.bm tr:last-child td{border:0}
.bm :is(th,td):not(:first-child){text-align:right}
.bm :is(th,td):last-child{padding-right:0}
.bm small{display:block;margin-top:4px}
.bm td b,.bm .roi-price{font-size:17px;font-weight:600;color:var(--h)}
.bm a.auc{display:inline-flex;align-items:center;min-height:36px;padding:0 16px;border-radius:980px;background:var(--accent,#00ccf5);color:#000;font-size:12px;font-weight:600;text-decoration:none;white-space:nowrap}
.bm-odds{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0 24px;margin:0 0 24px}
.bm-odds>div{border-top:1px solid var(--l);padding:12px 0 16px}
.bm-odds span{display:block}
.bm-odds b{display:block;font-size:28px;line-height:1.1;letter-spacing:-.02em;margin:8px 0 4px}
.bm-f{line-height:1.5;margin-top:24px;max-width:75ch}
.bm-f a{color:var(--accent,#00ccf5)}
@media(max-width:734px){.bm{width:calc(100% - 32px);margin-top:40px;padding:24px 20px}.bm-odds{grid-template-columns:1fr 1fr;gap:0 16px}.bm-odds b{font-size:24px}}
@media(max-width:600px){.bm :is(th,td){padding-right:12px}.bm table:not(:has(a.auc)) :is(th,td):nth-child(4){display:none}.bm table:not(:has(a.auc)) :is(th,td):nth-child(3){padding-right:0}.bm td b,.bm .roi-price{font-size:15px}}
</style>`;

const block = `<!-- BREAKS:${TK}:START — generated by tools/build-break-math.mjs from data/break-odds.json + data/indices.json + data/tiers.json. Do not hand-edit. -->
${CSS}
<section class="bm" id="breaks" data-prices-updated="${asOf}">
<div class="bm-eyebrow">Player break math · ${esc(ODDS.product)}</div>
<h2>What a player spot holds in autos</h2>
<p>In a player break you buy one prospect's slot and get every card of his that the case yields. A ${ODDS.boxesPerCase}-box case holds about <b>${(autos * N).toFixed(1)}</b> ${AUTO_LABEL} across ${N} players, so any one player averages <b>${autos.toFixed(2)} autos per case</b>, about one every ${casesPerAuto.toFixed(1)} cases. ${PRE ? `No ${esc(ODDS.markName || 'card in this product')} has a verified sale yet, so the table shows the odds only; the dollar column appears with the first sold marks.` : `Priced at his own sold mark, with numbered parallels at the tier ladder's multiples, that is <b>${evMult.toFixed(2)}× his base-auto mark per case</b>. A spot that costs more than the figure below is paying for base cards, refractors and the long shot.`}</p>
<div class="bm-odds"><div><span>No auto of your player</span><b>${pct(p0(1))}</b><small>1-case break</small></div><div><span>No auto of your player</span><b>${pct(p0(3))}</b><small>3-case break</small></div>${tail > 0 ? `<div><span>A /50-or-scarcer auto</span><b>${pct(pTail(3))}</b><small>3-case break</small></div><div><span>Value in that tail</span><b>${pct(tailShare)}</b><small>of the expected auto value</small></div>` : `<div><span>Autos per case</span><b>${(autos * N).toFixed(1)}</b><small>${ODDS.boxesPerCase} boxes · all players</small></div><div><span>One auto of your player</span><b>1 in ${casesPerAuto.toFixed(1)}</b><small>cases, on average</small></div>`}</div>
<p>Most spots come up empty on autos and a few win big: the average is carried by rare hits. ${ODDS.floorNote || "Any non-auto 1st Bowman Chromes of his that the case yields come on top and are not counted in the figures below."}</p>
${preLine}${tr ? `<div class="bm-wrap"><table>
<thead><tr><th>Player</th><th>${PRE ? "Sold mark" : "Base auto"}</th><th>${PRE ? "Autos / case" : "Expected auto value / case"}</th><th></th></tr></thead>
<tbody>
${tr}
</tbody></table></div>` : ""}
${inWindow && (!LINKS || LINKS.__all === undefined || LINKS.__all >= 3) ? `<p style="margin-top:12px"><a class="auc" href="${all}" data-break-until="${until || ""}" target="_blank" rel="sponsored nofollow noopener" data-evt="break_click" >All ${esc(ODDS.product.replace(/ Hobby$/, ""))} player break spots</a></p>` : ""}
<div class="bm-f">Odds: Topps' hobby pack odds for ${AUTO_LABEL} (${packs} packs per case; odds sheet as printed by <a href="${esc(ODDS.source)}" target="_blank" rel="noopener">Checklist Insider</a>, read ${mdy(ODDS.read)}). Assumes every one of the ${N} players is seeded equally — Topps publishes no per-player odds. ${tail > 0 ? `Parallels unnumbered to /35 counted at 1× base (a floor); /99 ${t("99")} · /50 ${t("50")} · /25 ${t("25")} · /10 ${t("10")} · /5 ${t("5")} from the <a href="/bowman-1st-chrome-index#tiers">serial tier ladder</a>; SuperFractors and non-auto cards left out. Base marks are 30-day sold medians. An expected value, not a price.` : `Every color parallel is counted as one auto and not valued; non-auto cards are left out. Expected counts, not prices.`} Hit counts are Poisson. Break links are eBay searches for this product only (affiliate links), shown from release to ${until ? mdy(until) : "—"}, when most breaks run; eBay limits breaks to its pre-approved sellers.</div>
<script>(function(){var t=new Date().toISOString().slice(0,10);document.querySelectorAll("#breaks a[data-break-until]").forEach(function(a){var u=a.getAttribute("data-break-until");if(u&&t>u){var p=a.closest("p");if(p&&p.querySelectorAll("a").length===1)p.remove();else{var s=document.createElement("span");s.className="bm-na";s.textContent="break window closed";a.replaceWith(s);}}});})();</script>
</section>
<!-- BREAKS:${TK}:END -->`;

const file = path.join(ROOT, x.page.replace(/^\//, "") + ".html");
let h = fs.readFileSync(file, "utf8");
const re = new RegExp(`<!-- BREAKS:${TK}:START[\\s\\S]*?<!-- BREAKS:${TK}:END -->`);
if (args.includes("--css-only")) {
  const m = h.match(re); if (!m) throw new Error("--css-only: no BREAKS:" + TK + " block");
  h = h.replace(re, m[0].replace(/<style id="bm-css">[\s\S]*?<\/style>/, () => CSS));
} else if (re.test(h)) h = h.replace(re, block);
else { const end = `<!-- ${TK}:END -->`; if (!h.includes(end)) throw new Error("no " + end); h = h.replace(end, end + "\n" + block); }
if (!DRY) fs.writeFileSync(file, h);
console.log(`${TK}: window to ${until} (${inWindow ? "open" : "closed"}) · P0 1c ${pct(p0(1))} 3c ${pct(p0(3))} · tail3 ${pct(pTail(3))} share ${pct(tailShare)} · autos/player/case ${autos.toFixed(3)} (1 in ${casesPerAuto.toFixed(1)} cases) · EV ${evMult.toFixed(3)}x base · rows ${rows.length} · links ${inWindow ? rows.filter((b) => !LINKS || (LINKS[b.name] || 0) >= 3).length : 0}`);
