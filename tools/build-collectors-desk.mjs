#!/usr/bin/env node
// persona: Rip (renamed from Gengar, Nov 2 2026, trademark) — the collector voice on these pages is Rip; Gengar stays only as the Pokémon / card name (desk no. 2).
// build-collectors-desk.mjs — Rip's Collector's Desk: one page per big Pokémon (Mo, Oct 5 2026: "make him love
// pokemon and collecting pokemon cards … suggests cards for big pokemon … 'these cards are true collectibles' …
// style it like the pokemon we are promoting, with animations, like the pikachu and lightning on the 30th").
//
// Editorial (Rip's copy, shelves, print ids, theme) lives in data/collect/<pokemon>.json. EVERY price on the page is
// read here from data/cards/<tk>.json (the index's own raw sold mark) and data/cards/g-<tk>.json (dated PSA 9 / PSA 10 /
// TAG 10 marks, R18), so the page re-marks whenever the indices do — re-run after the Monday/Thursday lanes.
// Links are built by tools/lib/epn.mjs and the grade phrases mirror js/grade-links.js (1st Ed / Shadowless / Unlimited
// filters, the "TAG 10" slab phrase). 'collect', never 'buy' — NO CALLS. Nothing here is an ask.
//
//   node tools/build-collectors-desk.mjs [--only charizard] [--check]
//
// Writes <slug>.html at the repo root with empty NAV markers and a <!-- BUYSTRIP --> placeholder; the page is folded into
// buy-strip.json / sitemap / nav search / its hub by tools/league/integrate.mjs from tools/league/manifests/<slug>.json
// (R27 path), then build-buy-strip --only <slug> · build-signup · build-nav.js.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ebaySearchUrl, assertClean, SACAT_TCG } from "./lib/epn.mjs";
import { THEMES, HERO_FX, HERO_JS } from "./collectors-desk/themes.mjs";
import { carryFooter } from "./lib/footer.mjs";
import { ripBlock, RIP_HEAD, RIP_CSS, darken } from "./lib/rip-shelf.mjs";
import { rawHolds } from "./lib/pt-holds.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const CHECK = args.includes("--check");
const ONLY = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const PT_HOLDS = Object.fromEntries(Object.keys(rawHolds(ROOT)).map((id) => [id, "Price Truth hold"]));   // data/price-truth/raw-holds.json
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const attr = (s) => esc(s).replace(/'/g, "&#39;");

// ---- grade phrases: keep in step with js/grade-links.js ------------------------------------------------------
const RAW_NOT = ' -psa -cgc -bgs -sgc -tag -beckett -graded -slab';
const TAG_Q = ' "TAG 10" -team -"tag team" -"all stars" -psa -cgc -bgs -sgc';
const UNL_NOT = ' -1st -shadowless -celebrations -celebration -"base set 2" -classic -1999-2000 -japanese -reprint';
const FIRST_NOT = ' -unlimited -celebration -celebrations';
const EXTRA = { ju99: ' -"no symbol"', aq03: " -reverse", sk03: " -reverse" };
const TT = { tu19: 1 };
const RAW_NOT_TT = ' -psa -cgc -bgs -sgc -"tag 10" -"tag 9" -beckett -graded -slab';
const TAG_Q_TT = ' "TAG 10" -psa -cgc -bgs -sgc';
function phrase(q, g, ed, tk) {
  const x = EXTRA[tk] || "";
  if (TT[tk]) return (g === "raw" ? q + RAW_NOT_TT : g === "psa9" ? q + ' psa 9 -"psa 10"' : g === "psa10" ? q + " psa 10" : q + TAG_Q_TT) + x;
  if (ed === "1st") return (g === "raw" ? q + RAW_NOT : g === "psa9" ? q + ' psa 9 -"psa 10"' + FIRST_NOT : g === "psa10" ? q + " psa 10" + FIRST_NOT : q + TAG_Q + FIRST_NOT) + x;
  if (ed === "shadowless") return (g === "raw" ? q + RAW_NOT : g === "psa9" ? q + ' psa 9 -"psa 10"' : g === "psa10" ? q + " psa 10" : q + TAG_Q) + " -1st" + x;
  if (g === "raw") return q + RAW_NOT + (ed ? " -1st -shadowless" : "") + x;
  const b = (ed ? q.replace(/\bunlimited\b/i, "").replace(/\s+/g, " ").trim() + UNL_NOT : q) + x;
  if (g === "psa9") return b + ' psa 9 -"psa 10"';
  if (g === "psa10") return b + " psa 10";
  return b + TAG_Q;
}

// ---- data ---------------------------------------------------------------------------------------------------
const setCache = {};
function loadSet(tk) {
  if (setCache[tk]) return setCache[tk];
  const j = JSON.parse(rd(`data/cards/${tk}.json`));
  const gf = path.join(ROOT, `data/cards/g-${tk}.json`);
  const g = fs.existsSync(gf) ? JSON.parse(fs.readFileSync(gf, "utf8")) : { cards: {} };
  const cards = Array.isArray(j.cards) ? j.cards : Object.values(j.cards || {});
  const hf = path.join(ROOT, `data/cards/h-${tk}.json`);
  const h = fs.existsSync(hf) ? JSON.parse(fs.readFileSync(hf, "utf8")) : { cards: {} };
  return (setCache[tk] = { meta: j, cards, g, h });
}
function card(id) {
  const tk = id.split("-")[0];
  const { meta, cards, g, h } = loadSet(tk);
  const c = cards.find((x) => x.id === id);
  if (!c) throw new Error(`card ${id} not in data/cards/${tk}.json`);
  const gr = (g.cards && g.cards[c.key || c.num]) || {};
  const ed = meta.ed === "1st" ? "1st" : meta.ed === "shadowless" ? "shadowless" : meta.wotc ? true : false;
  const hist = (h.cards && h.cards[c.key || c.num]) || null;
  return { ...c, tk, set: meta.set, setName: meta.name, page: meta.page, ticker: meta.ticker, theme: meta.theme, ed, window: meta.window || 30, gr, gAsOf: g.day || gr.asOf || null, nCards: cards.length, hist };
}

// Latest PSA 10 sale at a major auction house (Mo, Oct 27 2026: "Doesn't PSA collect, Goldin … have this information? We should
// have it and not show it empty"). data/house-sales.json is curated from the house's own lot page / sales history; it prints as its
// own labeled line under the eBay ladder — never pooled into a median, never a mark. Rows older than 24 months are not printed.
const HOUSE = (() => { try { return JSON.parse(rd("data/house-sales.json")).rows || {}; } catch { return {}; } })();
const houseRow = (id) => { const r = HOUSE[id]; if (!r || !r.price || !r.date || !r.house || !r.src) return null; return (Date.now() - Date.parse(r.date + "T12:00:00Z")) / 864e5 > 730 ? null : r; };
const money = (x) => x == null ? "" : x >= 1000 ? "$" + Math.round(x).toLocaleString("en-US") : "$" + x.toFixed(2);
const dateLong = (d) => { if (!d) return ""; const [y, m, dd] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, dd)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }); };
const dateShort = (d) => dateLong(d).replace(/, \d{4}$/, "");

function gradeCell(k, label, r, c) {
  r = r || {};
  // Nov 3 2026: a cell the ladder guards held (build-card-ladder.mjs → tools/lib/ladder-guard.mjs) prints no figure and feeds no chip
  if (r.held) return `<div class="lad-cell lad-na"><div class="lad-k">${label}</div><div class="lad-v">No verified sale</div><div class="lad-s">sales on file are being checked</div></div>`;
  // R18 desk ruling (Oct 8 2026): a graded median needs >= 3 dated sales rows of that grade; fewer print singly.
  // The ladder file still stores a 2-sale 90-day median — this page does not print it (Index Keeper, CoS weekly Oct 21).
  if (r.m != null && r.n >= 3) {
    return `<div class="lad-cell"><div class="lad-k">${label}</div><div class="lad-v">${money(r.m)}</div><div class="lad-s">median of ${r.n} ${r.n === 1 ? "sale" : "sales"} · ${r.basis === "90d" ? "90 days" : "30 days"}${r.asOf || c.gAsOf ? " · as of " + dateShort(r.asOf || c.gAsOf) : ""}</div></div>`;
  }
  // Oct 27 2026 (Mo): grail slabs trade a few times a year. When no 30/90-day mark exists but >= 3 title-verified sales do in
  // 12 months, print that 12-month median, labeled as such (build-card-ladder.mjs m365) — the window is on its face.
  if (r.m365 != null && r.n365 >= 3) {
    return `<div class="lad-cell lad-thin"><div class="lad-k">${label}</div><div class="lad-v">${money(r.m365)}</div><div class="lad-s">median of ${r.n365} sales · 12 months${r.last && r.last.d ? " · last " + dateShort(r.last.d) : ""}</div></div>`;
  }
  // R18 one-row form — but a lone TAG row far above the PSA 10 mark is a mislisted slab, not a sale worth printing
  const p10 = c.gr && c.gr.psa10 && c.gr.psa10.m;
  const sane = !(k === "tag10" && p10 && r.last && r.last.p > 3 * p10);
  if (r.last && r.last.d && sane) {
    const lead = r.n === 2 ? "last of 2 dated sales" : "1 dated sale";
    return `<div class="lad-cell lad-na"><div class="lad-k">${label}</div><div class="lad-v">Too few sales</div><div class="lad-s">${lead}, ${dateLong(r.last.d)}: ${money(r.last.p)}</div></div>`;
  }
  const hs = k === "psa10" && houseRow(c.id);
  return `<div class="lad-cell lad-na"><div class="lad-k">${label}</div><div class="lad-v">${k === "tag10" ? "No TAG sale" : hs ? "No eBay mark" : "No verified sale"}</div><div class="lad-s">${k === "tag10" ? "TAG is a small share of graded volume" : hs ? "trades at auction houses — latest sale below" : "no title-verified sale in 90 days"}</div></div>`;
}

function printBlock(slug, p, multi) {
  const c = card(p.id);
  const q = c.q;
  const cid = `${slug}-${c.id}`;
  const raw = assertClean(ebaySearchUrl({ q: phrase(q, "raw", c.ed, c.tk), customid: cid, sacat: SACAT_TCG }));
  const p10 = assertClean(ebaySearchUrl({ q: phrase(q, "psa10", c.ed, c.tk), customid: cid + "-psa10", sacat: SACAT_TCG }));
  const tag = assertClean(ebaySearchUrl({ q: phrase(q, "tag", c.ed, c.tk), customid: cid + "-tag", sacat: SACAT_TCG }));
  const track = (id) => `onclick="if(typeof gtag==='function')gtag('event','click',{item:'${id}',page:location.pathname})"`;
  // Raw cell (Index Keeper, CoS weekly Oct 21 2026). R18's >= 3 rule: n30 1-2 is no median — one sale prints as that sale,
  // two print as a count. A wide-window card (wn sales over win days, e.g. ND1E #107 at 180 d) prints its own window.
  // n30 null = the chase-six cards, which mark on PriceCharting's ungraded value (Pokémon KB P20, copy-only ruling).
  const rn = c.wn != null ? c.wn : c.n30;
  const rdays = c.wn != null ? (c.win || c.window) : c.window;
  const rAsOf = c.rawAsOf ? " · as of " + dateShort(c.rawAsOf) : "";
  // Oct 29 2026 (CoS desk, BLOCKED Gengar row): a raw figure held for a KB data check prints "No mark" with no number.
  // Night Crew Nov 23 (ledger O-60 (a), KB P82): the hard-coded ND1E #107 hold (KB P40, closed Nov 6) is gone, so that card
  // prints its own mark; only Price Truth's live holds (data/price-truth/raw-holds.json) print "No mark", and the line under
  // it gives the card's real sale count instead of "the one recent sale" (BS1E #4 sat beside 11).
  const RAW_HOLD = { ...PT_HOLDS };
  const rawCell = RAW_HOLD[c.id]
    ? `<div class="lad-cell lad-na"><div class="lad-k">Raw</div><div class="lad-v">Being re-read</div><div class="lad-s">${rn ? `${rn} dated sale${rn === 1 ? "" : "s"} in ${rdays} days, being re-checked` : "raw sales being re-checked"}</div></div>`
    : c.raw == null
    ? `<div class="lad-cell lad-na"><div class="lad-k">Raw</div><div class="lad-v">Not priced</div><div class="lad-s">too few clean raw sales to mark — trades graded</div></div>`
    : rn == null
    ? `<div class="lad-cell lad-raw"><div class="lad-k">Raw</div><div class="lad-v">${money(c.raw)}</div><div class="lad-s">PriceCharting's ungraded value${c.rawAsOf ? ", read " + dateShort(c.rawAsOf) : ""}</div></div>`
    : rn >= 3
    ? `<div class="lad-cell lad-raw"><div class="lad-k">Raw</div><div class="lad-v">${money(c.raw)}</div><div class="lad-s">median of ${rn} sales · ${rdays} days${rAsOf}</div></div>`
    : rn === 1
    ? `<div class="lad-cell lad-na"><div class="lad-k">Raw</div><div class="lad-v">Too few sales</div><div class="lad-s">1 dated sale in ${rdays} days: ${money(c.raw)}${rAsOf}</div></div>`
    : `<div class="lad-cell lad-na"><div class="lad-k">Raw</div><div class="lad-v">Too few sales</div><div class="lad-s">${rn ? rn + " dated sales" : "no dated sale"} in ${rdays} days — too few for a median${rAsOf}</div></div>`;
  const ratio = !RAW_HOLD[c.id] && c.raw && (rn == null || rn >= 3) && c.gr.psa10 && c.gr.psa10.m && c.gr.psa10.n >= 3 ? `<span class="lad-ratio">PSA 10 = <b>${(c.gr.psa10.m / c.raw).toFixed(1)}×</b> raw</span>` : "";
  // Past month (Mo, Oct 27 2026: "show the 30d performance of each card"). From PriceCharting's monthly series for the card
  // (data/cards/h-<tk>.json: [month, ungraded, grade 9, PSA 10]) — their monthly estimate built from sales, labeled as theirs.
  const pm = (() => {
    const hs = (c.hist || []).filter((r) => Array.isArray(r) && r.length >= 4);
    if (hs.length < 2) return "";
    const a = hs[hs.length - 2], b = hs[hs.length - 1];
    const pct = (i) => (a[i] > 0 && b[i] > 0 ? (b[i] / a[i] - 1) * 100 : null);
    const fmt = (v) => `<b class="${v > 0.5 ? "pm-up" : v < -0.5 ? "pm-dn" : ""}">${v > 0.5 ? "▲" : v < -0.5 ? "▼" : ""}${Math.abs(v) < 0.5 ? "flat" : Math.abs(v).toFixed(0) + "%"}</b>`;
    const MS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], mo = (m) => MS[+m.slice(5, 7) - 1];
    // Only where the grade trades often enough for a monthly figure to mean something (>= 10 sales in the mark's window, or the
    // chase-six raw value): PriceCharting's month on a 3-sale slab swings 100% on one sale, which reads as a move that isn't one.
    const rnn = c.wn != null ? c.wn : c.n30, p10 = c.gr && c.gr.psa10;
    const liquid = { 1: rnn == null || rnn >= 10, 3: !!(p10 && p10.m && p10.n >= 10) };
    // Price Truth 2026-11-18 (KB P81, ledger O-34; provisional O-18 rule): PriceCharting's newest month is often a partial or
    // pooled month (AQ03 Lugia #149: Nov $936.89 vs Oct $3,113.64 while 26 raw sales median $2,800 → "raw ▼70%"). A month that
    // breaks more than 2x from the prior month, or (raw) sits more than 2x from our own sold mark, is not printed as a move.
    const off2 = (x) => !(x > 0) || x > 2 || x < 0.5;
    const sane = (i) => !off2(b[i] / a[i]) && !(i === 1 && c.raw > 0 && off2(b[1] / c.raw));
    const parts = [[1, "raw"], [3, "PSA 10"]].map(([i, l]) => (!liquid[i] || pct(i) == null || !sane(i) ? null : `${l} ${fmt(pct(i))}`)).filter(Boolean);
    return parts.length ? `<span class="lad-pm" title="PriceCharting's monthly estimate for this card, ${mo(a[0])} vs ${mo(b[0])}">Past month: ${parts.join(" · ")} <i>(${mo(a[0])}→${mo(b[0])}, PriceCharting monthly)</i></span>` : "";
  })();
  const hr = houseRow(c.id);
  const house = hr ? `<div class="lad-house"><span class="lh-k">Auction house</span><span class="lh-v">Latest PSA 10 sale: <b>${money(hr.price)}</b> · ${esc(hr.house)} · ${dateLong(hr.date)} <a href="${attr(hr.src)}" target="_blank" rel="nofollow noopener">source&nbsp;&#8599;</a></span><span class="lh-s">${hr.bp ? "Price with buyer's premium, as the house reports it. " : ""}One sale, not part of the eBay figures above.${hr.note ? " " + esc(hr.note.charAt(0).toUpperCase() + hr.note.slice(1)) + "." : ""}</span></div>` : "";
  const rank = c.rank ? `<span class="lad-rank">No. ${c.rank} of ${c.nCards} in the <a href="${c.page}">${esc(c.ticker)}</a> index</span>` : `<span class="lad-rank">tracked outside the <a href="${c.page}">${esc(c.ticker)}</a> level</span>`;
  const imgName = `${c.name} #${c.num} ${c.set.replace(/^Pokémon TCG /, "")}`;
  return `
        <div class="print${multi ? " print-multi" : ""}" data-card="${attr(c.id)}">
          <div class="print-head">
            <span class="print-img" data-card-img="${attr(c.img || "")}" data-card-name="${attr(imgName)}" data-card-sub="pokemon" data-card-size="${multi ? "row" : "card"}"></span>
            <div class="print-id">
              ${multi ? `<div class="print-label">${esc(p.label)}</div>` : ""}
              <div class="print-set">${esc(c.name)} #${esc(c.num)} · ${esc(c.set.replace(/^Pokémon TCG /, ""))}</div>
              <div class="print-meta">${rank}${ratio}${pm}</div>
            </div>
          </div>
          <div class="ladder">
            ${rawCell}
            ${gradeCell("psa9", "PSA 9", c.gr.psa9, c)}
            ${gradeCell("psa10", "PSA 10", c.gr.psa10, c)}
            ${gradeCell("tag10", "TAG 10", c.gr.tag10, c)}
          </div>${house}
          <div class="print-links">
            <a class="lk lk-raw" href="${raw}" target="_blank" rel="noopener sponsored" ${track(cid)}>Raw on eBay &rarr;</a>
            <a class="lk lk-10" href="${p10}" target="_blank" rel="noopener sponsored" ${track(cid + "-psa10")}>PSA 10 &rarr;</a>
            <a class="lk lk-tag" href="${tag}" target="_blank" rel="noopener sponsored" title="TAG 10 slabs of this card on eBay (often none: TAG is a small share of graded volume)" ${track(cid + "-tag")}>TAG 10 &rarr;</a>
            <a class="lk lk-card" href="/card?id=${attr(c.id)}">Card page &rarr;</a>
          </div>
        </div>`;
}

function searchBlock(slug, e, i) {
  const cid = `${slug}-search-${i}`;
  const u = assertClean(ebaySearchUrl({ q: e.search.q, customid: cid, sacat: SACAT_TCG }));
  return `
        <div class="print print-search">
          <div class="print-set">${esc(e.search.sub || "not in our index yet · a search, not a price")}</div>
          <div class="print-links"><a class="lk lk-raw" href="${u}" target="_blank" rel="noopener sponsored" onclick="if(typeof gtag==='function')gtag('event','click',{item:'${cid}',page:location.pathname})">${e.search.label}</a></div>
        </div>`;
}

function entryBlock(slug, e, i, shelfKey) {
  const multi = e.prints.length > 1;
  return `
      <article class="ck ck-${shelfKey} reveal" style="--i:${i}">
        <div class="ck-top">
          <span class="ck-tag">${esc(e.tag)}</span>
          <h3>${esc(e.title)}</h3>
        </div>
        <p class="ck-why">${e.why}</p>
        ${e.note ? `<p class="ck-note">${esc(e.note)}</p>` : ""}
        <div class="prints">${e.prints.map((p) => printBlock(slug, p, multi)).join("")}${e.search ? searchBlock(slug, e, i) : ""}
        </div>
      </article>`;
}

function build(d) {
  const slug = d.slug;
  // a design-system page (DS_PAGES, below) does not print base.css's retired "Dungeon effects" block (glitch, scanlines, glows, pulses)
  const base = DS_PAGES.has(slug) ? rd("tools/collectors-desk/base.css").replace(/\/\* ═══ DUNGEON EFFECTS[\s\S]*?(?=\s*\/\* ===== CARD PHOTOS)/, "") : rd("tools/collectors-desk/base.css");
  const cards = d.shelves.flatMap((s) => s.entries.flatMap((e) => e.prints.map((p) => card(p.id))));
  const stamps = cards.flatMap((c) => [c.rawAsOf, c.gAsOf]).filter(Boolean).sort();
  const newest = stamps[stamps.length - 1];
  const oldest = stamps[0];
  // Q-112 (Build Loop, Nov 30 2026; LEDGER O-148, Gengar run 7): the visible stamp and data-prices-updated show the OLDEST
  // cell date, so a desk whose graded cells lag its raw re-mark never reads fresher than its stalest printed price.
  const updated = oldest;
  const nPrints = cards.length;
  const url = `https://www.shopcardhub.com/${slug}`;
  const col = d.colors;

  // Cupertino run 14 (P2): a design-system page drops the theme's FX (gradient headline, embers, breath, sprite) entirely
  const ds = DS_PAGES.has(slug);
  const themeCss = ds ? "" : THEMES[d.theme](col);
  const hc = d.heroCard ? card(d.heroCard) : null;
  const heroCard = hc ? `<div class="hero-card-photo hero-card"><span data-card-img="${attr(hc.img || "")}" data-card-name="${attr(hc.name + " #" + hc.num)}" data-card-sub="pokemon" data-card-size="hero" data-card-tilt="1"></span><div class="hero-card-cap">${esc(hc.name)} #${esc(hc.num)} &middot; ${esc(hc.set.replace(/^Pokémon TCG /, ""))}</div></div>` : "";
  // Cupertino run 15 (P1): the rip shelf, built from the shelf's own printed entries (tools/lib/rip-shelf.mjs)
  const rip = RIP_PAGES[slug] || null;
  const shelves = d.shelves.map((s) => {
    const grid = s.entries.map((e, i) => entryBlock(slug, e, i, s.key)).join("");
    return `
    <section class="shelf shelf-${s.key}" id="${s.key}">
      <div class="section-eyebrow">${esc(s.eyebrow)} · ${esc(s.label)}</div>
      <h2>${esc(s.label)}</h2>
      <p class="section-intro">${esc(s.blurb)}</p>${rip === s.key ? ripBlock({ key: s.key, label: esc(s.label), eyebrow: esc(s.eyebrow) }, grid) : ""}
      <div class="ck-grid">${grid}
      </div>
    </section>`;
  }).join("");

  const notes = d.collectingNotes.map((n) => `<div class="cn"><h3>${esc(n.h)}</h3><p>${n.p}</p></div>`).join("");
  const toc = d.shelves.map((s) => `<a href="#${s.key}">${esc(s.label)}</a>`).join("");

  const jsonld = JSON.stringify({ "@context": "https://schema.org", "@type": "Article", headline: d.title.replace(/ \| .*$/, ""), url, datePublished: "2026-10-05", dateModified: newest, author: { "@type": "Organization", name: "ShopCardHub" }, publisher: { "@type": "Organization", name: "ShopCardHub", url: "https://www.shopcardhub.com" }, description: d.description });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="view-transition" content="same-origin">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <title>${esc(d.title)}</title>
  <meta name="description" content="${attr(d.description)}">
  <meta name="keywords" content="${attr(d.keywords)}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:title" content="${attr(d.title)}">
  <meta property="og:description" content="${attr(d.description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:site_name" content="ShopCardHub">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:site" content="@shopcardhub">
  <meta property="og:image" content="https://www.shopcardhub.com/og/pokemon.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="628">
  <meta name="twitter:image" content="https://www.shopcardhub.com/og/pokemon.png">
  <script type="application/ld+json">${jsonld}</script>
<style>
${base}
</style>
  <!-- Google Analytics — gtag.js is deferred until first interaction or idle (tools/apply-site-fixes.mjs) -->
  <script data-gtag-deferred="G-2Q52C5EKG7">
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-2Q52C5EKG7');
    (function(){
      var done = false;
      function load(){
        if (done || navigator.webdriver) return; done = true;
        var s = document.createElement('script'); s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=G-2Q52C5EKG7';
        document.head.appendChild(s);
      }
      var evs = ['pointerdown','keydown','scroll','touchstart'];
      function onEv(){ load(); evs.forEach(function(e){ window.removeEventListener(e, onEv); }); }
      evs.forEach(function(e){ window.addEventListener(e, onEv, { passive:true }); });
      function idle(){ if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout:4000 }); else window.setTimeout(load, 4000); }
      if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle);
    })();
  </script>
  <link rel="stylesheet" href="/css/site-fixes.css">
  <!-- COLLECTOR'S DESK THEME (${d.theme}) — generated by tools/build-collectors-desk.mjs from data/collect/${d.pokemon.toLowerCase()}.json -->
  <style id="desk-theme">
${DESK_CSS(col)}
${themeCss}${ds ? DS_CSS : ""}${rip ? RIP_CSS(darken(col.accent)) : ""}
  </style>${rip ? "\n  " + RIP_HEAD : ""}
</head>
<body>

<!-- NAV -->
<!-- NAV:START -->
<!-- NAV:END -->

<section class="hero desk-hero" style="border-top:none;">
${ds ? "" : `  <div class="hero-fx" aria-hidden="true">${HERO_FX[d.theme]()}</div>\n`}  <div class="container">
   <div class="hero-copy">
    <div class="hero-eyebrow">Rip's Collector's Desk &middot; No. ${d.deskNo} &middot; ${esc(d.pokemon)}</div>
    <h1>${d.h1}</h1>
    <p class="hero-sub">${esc(d.intro)}</p>
    <div class="desk-toc">${toc}<a href="#notes">Collecting notes</a></div>
    <div class="hero-meta">
      <span data-prices-updated="${updated}">${ds ? "" : "&#128337; "}Recent sales as of ${dateLong(updated)}</span>
      <span>${ds ? "" : "&#128202; "}${nPrints} prints, each from its own set index</span>
      <span>${ds ? "" : "&#127991;&#65039; "}Raw &middot; PSA 9 &middot; PSA 10 &middot; TAG 10</span>
    </div>
   </div>
   ${heroCard}
  </div>
</section>

<!-- BUYSTRIP -->

<div class="container">

  <aside class="narrator reveal">
    <div class="narrator-chip"><span class="narrator-eye"></span>Rip</div>
    <p>${esc(d.narratorNote)}</p>
  </aside>
${shelves}

  <section id="notes">
    <div class="section-eyebrow">The desk notes</div>
    <h2>How to collect ${esc(d.pokemon)} without getting burned</h2>
    <div class="cn-grid">${notes}</div>
  </section>

  <section class="means">
    <div class="section-eyebrow cyan">Where every number came from</div>
    <h2>Method</h2>
    <p class="section-intro" style="margin-bottom:0;"><b>Raw</b> is each card's sold mark in its own ShopCardHub set index: the median of its clean ungraded sold comps (PriceCharting completed sales) over the trailing 30 days, 90 days on the 1st Edition and Shadowless indices, re-marked Monday and Thursday — the same number as the index table and the card page. <b>PSA 9, PSA 10 and TAG 10</b> are read from dated completed sales whose own listing title names that grade: the median of 3 or more sales, over 30 days or else 90. Fewer than 3 is no mark; the latest sale is shown as one dated sale, never as a price. Where a raw cell reads PriceCharting's ungraded value, that is the figure instead of a median. A raw vintage copy can be in any condition, so a raw mark on a 1999 card is a typical raw sale, not a near-mint price. Marks on this page were read between ${dateLong(oldest)} and ${dateLong(newest)}. eBay links are searches for the exact print on each row, with our affiliate tag — live listings, never a price. Nothing on this desk is a call to buy or sell. <a href="/how-prices-work">How prices work →</a></p>
  </section>

  <div class="disclosure">ShopCardHub earns an eBay Partner Network commission on qualifying purchases made through the links on this page, at no extra cost to you. Prices shown are dated sold comps from our index data; they are not offers and not advice. Card images are verified eBay listing photos and link to that listing. <a href="/affiliate-disclosure">Affiliate disclosure</a></div>

</div>

<footer>
  <div class="footer-inner">
    <a href="/" class="logo" style="text-decoration:none;">Shop<span>Card</span>Hub</a>
    <nav class="footer-links">
      <a href="/">Home</a>
      <a href="/indices">Indices</a>
      <a href="/cards">Card pages</a>
      <a href="/tag-grading-guide">TAG Grading</a>
      <a href="/psa-grading-guide">Grading Guide</a>
      <a href="https://twitter.com/shopcardhub" target="_blank" rel="noopener">@shopcardhub</a>
    </nav>
    <div class="footer-copy">
      <a href="/research" style="color:inherit;">All Guides</a> · <a href="/about" style="color:inherit;">About</a> · <a href="/affiliate-disclosure" style="color:inherit;">Affiliate Disclosure</a> · <a href="/privacy" style="color:inherit;">Privacy Policy</a><br>
      © 2026 ShopCardHub · shopcardhub.com · <a href="https://twitter.com/shopcardhub" style="color:inherit;" target="_blank" rel="noopener">@shopcardhub</a><br>
      ShopCardHub participates in the eBay Partner Network. Not affiliated with PSA, TAG or The Pokémon Company.
    </div>
  </div>
</footer>

<script>
(function(){
  // scroll reveal (same contract as the guide pages: .reveal → .visible)
  var els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) { els.forEach(function(e){ e.classList.add('visible'); }); return; }
  var io = new IntersectionObserver(function(en){ en.forEach(function(x){ if (x.isIntersecting) { x.target.classList.add('visible'); io.unobserve(x.target); } }); }, { rootMargin:'0px 0px -8% 0px', threshold:0.08 });
  els.forEach(function(e){ io.observe(e); });
})();
${ds ? "" : HERO_JS[d.theme]()}
</script>${rip ? '\n<script src="/js/rip-shelf.js?v=1" defer></script>' : ""}
<script src="/js/card-img.js?v=4" defer></script>
</body>
</html>
`;
}

// ---- design-system pages (Cupertino run 14, P2 of the Nov 10 motion ruling; DESIGN-SYSTEM.md "Best-cards pages") ---------
// One page at a time: Charizard first; gengar, lugia, mewtwo, pikachu and umbreon join this set after P1's 14-day read.
// On these pages the theme's FX are not printed (above) and DS_CSS, appended last, puts the page on the site's tokens:
// one accent (the character's colour stays in --pb / --dk2 / --dkg for the P1 foil), sentence case, 400 + 600, tiles
// separated by tone and space, one filled button per print (Raw on eBay), no glow, no looping motion. Words, figures,
// links and order are unchanged.
const DS_PAGES = new Set(["best-charizard-cards"]);
// P1 "Rip opens the shelf" (Motion seat, Cupertino run 15): page slug → the shelf that opens as a pack. One page, one shelf,
// until the 14-day read (clicks/100 clean sessions vs the prior 14 d; kill on clicks down, any CLS, or the buy strip off screen 1).
const RIP_PAGES = { "best-charizard-cards": "grail" };
const DS_CSS = `
    /* Cupertino run 14 (P2): DESIGN-SYSTEM.md "Best-cards pages" */
    html:root { --accent:#00ccf5; --accent-dim:rgba(0,204,245,.1); --accent-glow:transparent; }
    body::after, .hero::before, .hero-eyebrow::before, .section-eyebrow::after, .ck-grail::before { display:none !important; }
    .narrator-eye { animation:none; }
    .lad-v, .ck-tag { text-shadow:none; }
    .hero.desk-hero { padding:56px 0 40px; }
    .hero-eyebrow { font:600 12px/1.33 var(--ds-font); letter-spacing:0; text-transform:none; color:var(--text-dim); margin-bottom:12px; }
    .hero h1 { font-size:var(--ds-fs-h2); font-weight:600; line-height:1.1; letter-spacing:-.015em; text-transform:none; max-width:14em; margin-bottom:16px; }
    .hero h1 em { color:var(--text-dim); }
    .hero-sub { font-size:17px; line-height:1.47; color:var(--text); max-width:640px; margin-bottom:0; }
    .desk-toc { gap:8px; margin:24px 0 0; }
    .desk-toc a { display:inline-flex; align-items:center; min-height:36px; padding:0 16px; border:0; border-radius:980px; background:var(--ds-surface-1); font:400 14px/1 var(--ds-font); letter-spacing:0; text-transform:none; color:var(--text); transition:background var(--ds-dur-ui) var(--ds-ease), color var(--ds-dur-ui) var(--ds-ease); }
    .desk-toc a:hover { background:var(--ds-surface-3); color:var(--text-head); }
    .hero-meta { gap:4px 20px; margin-top:16px; font:400 12px/1.33 var(--ds-font); letter-spacing:0; text-transform:none; }
    .hero-card { filter:none; }
    .hero-card .sch-cimg-hero { box-shadow:none !important; }
    .hero-card-cap { font:400 12px/1.33 var(--ds-font); letter-spacing:0; text-transform:none; }
    .bstrip-wrap { margin-top:8px; }
    /* the signup now sits on the first screen at >= 1000 px: reserve its widest render (3 lines of tape copy, 76 px) loaded or not */
    @media (min-width: 1000px) { .sch-signup[data-signup] { min-height:76px !important; } }
    .narrator { margin:48px 0 0; padding:24px; border:0; border-radius:var(--ds-radius); background:var(--ds-surface-1); }
    .narrator p { font-size:17px; line-height:1.47; max-width:44em; }
    .narrator-chip { font:600 12px/1.33 var(--ds-font); letter-spacing:0; text-transform:none; color:var(--text-dim); }
    .narrator-eye { width:8px; height:8px; background:var(--ds-text-3); box-shadow:none; }
    section, section.shelf { border-top:0; }
    section.shelf { padding:72px 0 0; }
    section#notes, section.means { padding:72px 0 0; }
    .section-eyebrow { font:600 12px/1.33 var(--ds-font); letter-spacing:0; text-transform:none; color:var(--text-dim); margin-bottom:8px; }
    h2 { font-size:var(--ds-fs-h2); font-weight:600; line-height:1.1; letter-spacing:-.015em; text-transform:none; margin-bottom:12px; }
    h3 { font-weight:600; text-transform:none; }
    .section-intro { font-size:17px; line-height:1.47; color:var(--text-dim); max-width:640px; margin-bottom:32px; }
    .ck-grid { gap:24px; margin-top:0; }
    .ck { padding:32px; border:0; border-radius:var(--ds-radius); background:var(--ds-surface-1); transition:none; }
    .ck:hover { box-shadow:none; }
    .ck-top { display:block; margin-bottom:12px; }
    .ck-tag { display:block; margin-bottom:4px; padding:0; background:none !important; font:600 12px/1.33 var(--ds-font); letter-spacing:0; text-transform:none; color:var(--text-dim); }
    .ck-top h3 { font-size:var(--ds-fs-tile); line-height:1.17; letter-spacing:0; }
    .ck-why { font-size:17px; line-height:1.47; max-width:40em; margin-bottom:0; }
    .ck-note { font-size:14px; line-height:1.43; border-left:0; padding-left:0; max-width:48em; margin:12px 0 0; }
    .prints { gap:40px; margin-top:32px; }
    .print { padding:0; border:0; border-radius:0; background:none; }
    .print-head { gap:16px; margin-bottom:16px; }
    .print-label { font:600 21px/1.17 var(--ds-font); text-transform:none; }
    .print-set { font-size:14px; line-height:1.43; margin-top:4px; }
    .print-meta { gap:4px 16px; margin-top:4px; font:400 12px/1.33 var(--ds-font); letter-spacing:0; }
    .print-meta b { font-weight:600; }
    .print-meta .lad-pm i { opacity:1; }
    .lad-house { margin-top:8px; padding:12px 16px; border:0; border-radius:12px; background:var(--ds-surface-2); gap:4px 12px; font-size:14px; }
    .lad-house .lh-k { font:600 12px/1.33 var(--ds-font); letter-spacing:0; text-transform:none; color:var(--text-dim); }
    .lad-house b { font-size:14px; font-weight:600; } .lad-house .lh-s { font-size:12px; }
    .ladder { gap:8px; }
    .lad-cell { padding:12px 16px; border:0; border-radius:12px; background:var(--ds-surface-2); }
    .lad-raw { border-top:0; }
    .lad-k { font:600 12px/1.33 var(--ds-font); letter-spacing:0; text-transform:none; margin-bottom:4px; }
    .lad-v { font:600 24px/1.1 var(--ds-font); letter-spacing:-.01em; }
    .lad-na .lad-v { font-size:17px; font-weight:600; padding-top:2px; }
    .lad-s { font-size:12px; line-height:1.33; margin-top:4px; }
    .print-links { gap:8px; margin-top:16px; align-items:center; }
    .lk { justify-content:center; min-height:44px; padding:0 18px; border:0; border-radius:980px; background:var(--ds-surface-3); font:600 14px/1 var(--ds-font); letter-spacing:0; text-transform:none; color:var(--text-head); transition:background var(--ds-dur-ui) var(--ds-ease); }
    .lk:hover { background:#3a3a3c; color:var(--text-head); }
    .lk:active { transform:scale(.98); }
    .lk-raw { background:var(--accent); color:#000; }
    .lk-raw:hover { background:#33d6f7; color:#000; }
    .lk-10, .lk-tag { border:0; } .lk-10:hover, .lk-tag:hover { background:#3a3a3c; }
    .lk-card { background:none; padding:0 8px; font-weight:400; color:var(--accent); }
    .lk-card:hover { background:none; color:var(--accent); text-decoration:underline; }
    .cn-grid { gap:24px; margin-top:24px; }
    .cn { padding:24px; border:0; border-radius:var(--ds-radius); background:var(--ds-surface-1); }
    .cn h3 { font-size:21px; line-height:1.19; margin-bottom:8px; }
    .cn p { font-size:17px; line-height:1.47; }
    .disclosure { margin:48px 0; padding:16px 20px; border:0; border-radius:12px; background:var(--ds-surface-1); font-size:12px; line-height:1.5; }
    .reveal { transition:opacity var(--ds-dur-reveal) var(--ds-ease), transform var(--ds-dur-reveal) var(--ds-ease); }
    @media (max-width: 760px) {
      .hero.desk-hero { padding:32px 0 24px; }
      .ck { padding:24px 20px; }
      .ck-top h3 { font-size:var(--ds-fs-tile); }
      .lad-v { font-size:21px; }
      .print-links { display:grid; grid-template-columns:1fr 1fr; }
      .lk-raw, .lk-card { grid-column:1 / -1; } .lk-card { justify-self:start; }
      section.shelf, section#notes, section.means { padding-top:56px; }
    }`;

// ---- desk layout CSS (theme-independent; colors come in as tokens) ----------------------------------------------
const DESK_CSS = (c) => `
    :root { --accent:${c.accent}; --accent-dim:${hexa(c.accent, 0.10)}; --accent-glow:${hexa(c.accent, 0.28)}; --pb:${c.accent}; --dk2:${c.accent2}; --dkg:${c.glow}; --nar:${c.narrator}; --nar-dim:${hexa(c.narrator, 0.12)}; }
    ::selection { background:${hexa(c.accent, 0.9)}; color:#000; }
    .hero.desk-hero { padding:72px 0 44px; }
    .hero::before { background:radial-gradient(ellipse at 18% 0%, ${hexa(c.accent, 0.13)} 0%, transparent 62%) !important; }
    .hero-eyebrow { color:var(--nar); } .hero-eyebrow::before { background:var(--nar); }
    .hero h1 em { color:var(--accent); font-style:normal; display:block; }
    .hero-sub { max-width:640px; color:var(--text); }
    .hero-fx { position:absolute; inset:0; overflow:hidden; pointer-events:none; z-index:0; }
    .hero .container { position:relative; z-index:2; }
    .hero-copy { display:contents; }
    .hero-card { text-align:center; filter:drop-shadow(0 24px 40px rgba(0,0,0,0.6)); animation:hero-card-in 1.1s ease-out .3s both; }
    @keyframes hero-card-in { 0% { opacity:0; transform:translateY(18px) rotate(-4deg); } 100% { opacity:1; transform:none; } }
    .hero-card .sch-cimg-hero { box-shadow:0 0 0 1px ${hexa(c.accent, 0.35)}, 0 24px 60px -24px ${hexa(c.accent, 0.7)} !important; }
    .hero-card-cap { font-family:var(--fm); font-size:10px; letter-spacing:1.5px; text-transform:uppercase; color:var(--text-dim); margin-top:12px; }
    @media (max-width: 760px) { .hero-card { display:none !important; } }
    .desk-toc { display:flex; flex-wrap:wrap; gap:8px; margin:22px 0 4px; }
    .desk-toc a { font-family:var(--fm); font-size:10px; font-weight:700; letter-spacing:2px; text-transform:uppercase; color:var(--text-head); border:1px solid var(--border2); padding:7px 12px; border-radius:2px; background:rgba(255,255,255,0.03); transition:border-color .15s, background .15s; }
    .desk-toc a:hover { border-color:var(--accent); background:var(--accent-dim); text-decoration:none; }
    /* narrator */
    .narrator { margin:40px 0 8px; padding:20px 22px 18px; background:var(--bg2); border:1px solid var(--border); border-left:3px solid var(--nar); position:relative; }
    .narrator p { font-size:15px; line-height:1.7; color:var(--text); margin:0; }
    .narrator-chip { display:inline-flex; align-items:center; gap:8px; font-family:var(--fm); font-size:10px; font-weight:700; letter-spacing:3px; text-transform:uppercase; color:var(--nar); margin-bottom:10px; }
    .narrator-eye { width:10px; height:10px; border-radius:50%; background:var(--nar); box-shadow:0 0 10px var(--nar); animation:nar-blink 4s ease-in-out infinite; }
    @keyframes nar-blink { 0%,88%,100% { transform:scaleY(1); } 92% { transform:scaleY(0.15); } }
    /* shelves */
    section.shelf { padding:56px 0 24px; }
    .section-eyebrow { color:var(--accent); } .section-eyebrow::after { background:linear-gradient(90deg, ${hexa(c.accent, 0.5)}, transparent); }
    .ck-grid { display:grid; gap:18px; margin-top:8px; }
    .ck { background:var(--bg2); border:1px solid var(--border); border-left:3px solid var(--accent); padding:22px 24px 18px; position:relative; transition:box-shadow .25s, border-color .25s, transform .25s; }
    .ck:hover { box-shadow:0 0 0 1px ${hexa(c.accent, 0.25)}, 0 20px 50px -30px ${hexa(c.accent, 0.6)}; }
    .ck-grail { border-left-color:var(--dkg); }
    .ck-grail::before { content:''; position:absolute; inset:0; pointer-events:none; background:linear-gradient(120deg, transparent 30%, ${hexa(c.glow, 0.05)} 50%, transparent 70%); background-size:200% 100%; animation:ck-sheen 9s linear infinite; }
    @keyframes ck-sheen { 0% { background-position:200% 0; } 100% { background-position:-200% 0; } }
    .ck-top { display:flex; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:10px; }
    .ck-top h3 { margin:0; font-size:24px; }
    .ck-tag { font-family:var(--fm); font-size:11px; font-weight:700; letter-spacing:1.5px; text-transform:uppercase; color:#000; background:var(--accent); padding:4px 8px; border-radius:2px; white-space:nowrap; }
    .ck-grail .ck-tag { background:var(--dkg); }
    .ck-starter .ck-tag { background:var(--green); }
    .ck-why { font-size:15px; line-height:1.72; color:var(--text); max-width:820px; margin-bottom:8px; }
    .ck-note { font-size:13px; line-height:1.6; color:var(--text-dim); border-left:2px solid var(--border2); padding-left:12px; max-width:820px; margin:10px 0 6px; }
    .prints { display:grid; gap:14px; margin-top:16px; }
    .print { background:var(--bg3); border:1px solid var(--border); padding:14px 16px 12px; }
    .print-head { display:flex; gap:14px; align-items:flex-start; margin-bottom:12px; }
    .print-img { flex-shrink:0; }
    .print-label { font-family:var(--fd); font-size:19px; font-weight:800; text-transform:uppercase; color:var(--text-head); line-height:1.1; }
    .print-set { font-size:13px; color:var(--text-dim); margin-top:2px; }
    .print-meta { display:flex; flex-wrap:wrap; gap:6px 16px; margin-top:6px; font-family:var(--fm); font-size:11px; letter-spacing:.5px; color:var(--text-dim); }
    .print-meta b { color:var(--text-head); }
    .print-meta .lad-pm i { font-style:normal; opacity:.7; } .print-meta b.pm-up { color:var(--green,#00e07a); } .print-meta b.pm-dn { color:var(--red,#ff2e55); }
    .lad-house { margin-top:8px; padding:9px 12px; background:var(--bg2); border:1px dashed var(--border2,var(--border)); border-left:2px solid #d4af37; font-size:13px; color:var(--text); display:flex; flex-wrap:wrap; gap:4px 12px; align-items:baseline; }
    .lad-house .lh-k { font-family:var(--fm); font-size:10px; letter-spacing:1.2px; text-transform:uppercase; color:#d4af37; }
    .lad-house b { color:var(--text-head); font-size:15px; } .lad-house a { color:var(--text-dim); white-space:nowrap; }
    .lad-house .lh-s { flex-basis:100%; font-size:11px; color:var(--text-dim); }
    .ladder { display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:8px; }
    .lad-cell { background:var(--bg2); border:1px solid var(--border); padding:10px 12px 9px; min-width:0; }
    .lad-raw { border-top:2px solid var(--accent); }
    .lad-k { font-family:var(--fm); font-size:11px; font-weight:700; letter-spacing:1px; text-transform:uppercase; color:var(--text-dim); margin-bottom:4px; }
    .lad-v { font-family:var(--fd); font-size:24px; font-weight:900; color:var(--text-head); line-height:1; }
    .lad-na .lad-v { font-size:15px; font-weight:700; color:var(--text-dim); padding-top:4px; }
    .lad-s { font-size:11px; color:var(--text-dim); margin-top:5px; line-height:1.4; }
    .print-links { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
    .lk { font-family:var(--fm); font-size:11px; font-weight:700; letter-spacing:1.2px; text-transform:uppercase; display:inline-flex; align-items:center; min-height:40px; padding:8px 12px; border-radius:2px; border:1px solid var(--border2); color:var(--text-head); background:rgba(255,255,255,0.03); transition:background .15s, border-color .15s, color .15s; }
    .lk:hover { text-decoration:none; color:#fff; border-color:var(--accent); background:var(--accent-dim); }
    .lk-raw { background:var(--accent); color:#000; border-color:var(--accent); }
    .lk-raw:hover { background:#fff; color:#000; }
    .lk-10 { border-color:${hexa("#f5c800", 0.5)}; } .lk-10:hover { border-color:#f5c800; background:rgba(245,200,0,0.12); }
    .lk-tag { border-color:${hexa("#00e07a", 0.5)}; } .lk-tag:hover { border-color:#00e07a; background:rgba(0,224,122,0.12); }
    .lk-card { color:var(--text-dim); }
    /* notes */
    .cn-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:16px; margin-top:28px; }
    .cn { background:var(--bg2); border:1px solid var(--border); border-top:2px solid var(--accent); padding:20px 22px; }
    .cn h3 { font-size:19px; margin-bottom:8px; }
    .cn p { font-size:14px; line-height:1.7; color:var(--text); margin:0; }
    /* reveal */
    .reveal { opacity:0; transform:translateY(14px); transition:opacity .5s ease, transform .5s ease; transition-delay:calc(var(--i, 0) * 60ms); }
    .reveal.visible { opacity:1; transform:none; }
    @media (max-width: 760px) {
      .hero.desk-hero { padding:48px 0 32px; }
      .ck { padding:18px 16px 14px; }
      .ck-top h3 { font-size:21px; }
      .ladder { grid-template-columns:repeat(2, minmax(0,1fr)); }
      .lad-v { font-size:21px; }
      .print-links { gap:6px; } .lk { padding:9px 10px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .reveal { opacity:1; transform:none; transition:none; }
      .ck-grail::before, .narrator-eye { animation:none; }
    }`;

function hexa(hex, a) { const h = hex.replace("#", ""); const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }

// ---- themes: the Pokémon's own element, like Pikachu's lightning on the 30th page ---------------------------------
// ---- run ----------------------------------------------------------------------------------------------------
const files = fs.readdirSync(path.join(ROOT, "data/collect")).filter((n) => n.endsWith(".json") && (!ONLY || n === ONLY + ".json"));
for (const f of files) {
  const d = JSON.parse(rd(`data/collect/${f}`));
  if (!THEMES[d.theme]) throw new Error(`no theme "${d.theme}" (have ${Object.keys(THEMES).join(", ")})`);
  const out = path.join(ROOT, d.slug + ".html");
  let html = build(d);
  // keep the generated NAV / BUYSTRIP / SIGNUP blocks of an existing page (they are machine-owned by other tools)
  if (fs.existsSync(out)) {
    const prev = fs.readFileSync(out, "utf8");
    const keep = (re) => { const m = prev.match(re); return m ? m[0] : null; };
    const nav = keep(/<!-- NAV:START -->[\s\S]*?<!-- NAV:END -->/);
    if (nav) html = html.replace(/<!-- NAV:START -->[\s\S]*?<!-- NAV:END -->/, () => nav);
    const strip = keep(/<!-- BUYSTRIP:START[\s\S]*?<!-- BUYSTRIP:END -->(\s*<!-- SIGNUP:START[\s\S]*?<!-- SIGNUP:END -->)?/);
    if (strip) html = html.replace("<!-- BUYSTRIP -->", () => strip);
  }
  // self-test every EPN link outside the machine-owned NAV block (its search script holds a URL template, checked by build-nav)
  const own = html.replace(/<!-- NAV:START -->[\s\S]*?<!-- NAV:END -->/, "");
  const links = (own.match(/https:\/\/www\.ebay\.com\/sch\/[^"']+/g) || []);
  links.forEach((u) => assertClean(u.replace(/&amp;/g, "&")));
  if (/\$\$/.test(html)) throw new Error("placeholder price in output");
  console.log(`${CHECK ? "[check] " : ""}${d.slug}.html — ${links.length} EPN links, ${html.length} bytes`);
  // keep the generated site footer (tools/build-footer.js) if the page already has one; else this file's own footer
  html = html.replace(/<footer>[\s\S]*?<\/footer>/, (m) => carryFooter(out, m));
  if (!CHECK) fs.writeFileSync(out, html);
}
