#!/usr/bin/env node
// build-rip-sheet.mjs — the rip sheet: the first block on a Pokémon set page (CoS, Dec 29 2026; ruling
// claude/cos/RULING-2026-12-29-hobby-first.md, B; spec and blind read: claude/cos/ivan-sessions-2026-12-29.md).
//
// A collector who just opened a pack reads one screen: which tracked cards of this set are worth $5 or more,
// in three groups, each with its number, dated raw sold price and PSA 10 sold price. Cards under $5 are counted,
// not listed. The set index stays underneath as proof.
//
// Every figure is read from files the price lanes already write. Nothing is typed here:
//   data/indices.json   <TK>.basket[]      raw price + asOf (the weekly re-mark)
//   data/cards/<tk>.json  cards[]          eBay search phrase (q) and photo key (img)
//   data/cards/g-<tk>.json cards[num]      PSA 10 sold mark (m) + asOf
// One eBay link per row, only on rows at $20 or more, labeled as live listings (tools/lib/epn.mjs builds it).
// No verdicts: the grading column is the PSA 10 mark divided by the raw mark, nothing more.
//
// The block is written between <!-- RIPSHEET:START --> and <!-- RIPSHEET:END -->, placed right after LOCALNAV:END
// on first run. Idempotent. Usage: node tools/build-rip-sheet.mjs [--dry]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ebaySearchUrl, SACAT_TCG } from "./lib/epn.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DRY = process.argv.includes("--dry");

// Sets that carry a rip sheet. `tracked` says, in plain words, which cards the basket covers, so the page never
// calls an unpriced card bulk. Add a set only after its blind review (one at a time).
const SETS = [
  { tk: "DR25", page: "destined-rivals-index.html", set: "Destined Rivals", setTotal: "182",
    tracked: "the 62 cards numbered above 182 (#183 to #244)", untracked: "#1 to #182" },
];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attr = (s) => esc(s).replace(/"/g, "&quot;");
const usd = (n) => "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };
const shortDay = (iso) => { const [, m, d] = iso.split("-").map(Number); return `${MONTHS[m - 1]} ${d}`; };
const maxDate = (xs) => xs.filter(Boolean).sort().pop();

// Group heads are the price range itself (Cupertino, Dec 29 2026: "Chases", "Hits" and "Sleeve it" were jargon).
const GROUPS = [
  { id: "g100", range: "$100 and up", min: 100, max: Infinity },
  { id: "g20", range: "$20 to $99.99", min: 20, max: 100 },
  { id: "g5", range: "$5 to $19.99", min: 5, max: 20 },
];

// Look: claude/agents/cupertino/DESIGN-SYSTEM.md (Cupertino, Dec 29 2026). Apple's tech-specs grammar: a two-tone
// headline, label-over-value figures on hairlines, then plain rows. One 980 px column; rows in two columns from 900 px.
// js/card-img.js sizes the thumb inline (44x62), so the thumb's size here carries !important.
const CSS = `
.rip{box-sizing:border-box;max-width:1060px;margin:0 auto;padding:28px var(--ds-gutter,16px) 16px;font-family:var(--ds-font,var(--fb));color:var(--text,#d2d2d7);font-variant-numeric:tabular-nums}
.rip *{box-sizing:border-box}
.rip .rip-eye{font-size:12px;line-height:1.33;font-weight:600;color:var(--text-dim,#a1a1a6);margin:0 0 8px}
.rip h2{font-size:var(--ds-fs-h2,28px);line-height:1.1;font-weight:600;letter-spacing:-.015em;text-transform:none;color:var(--text-head,#f5f5f7);margin:0;text-wrap:balance}
.rip h2 span{display:block;color:var(--text-dim,#a1a1a6)}
.rip .rip-lead{font-size:17px;line-height:1.47;font-weight:400;color:var(--text,#d2d2d7);margin:12px 0 0;max-width:36em}
.rip .rip-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 16px;margin:24px 0 0;padding:0}
.rip .rip-stats div{border-top:1px solid var(--border2,rgba(255,255,255,.12));padding:12px 0 16px;min-width:0}
.rip .rip-stats dt{font-size:12px;line-height:1.33;font-weight:400;color:var(--text-dim,#a1a1a6);margin:0}
.rip .rip-stats dd{font-size:24px;line-height:1.17;font-weight:600;letter-spacing:-.02em;color:var(--text-head,#f5f5f7);margin:4px 0 0}
.rip .rip-stats dd small{display:block;font-size:12px;line-height:1.33;font-weight:400;letter-spacing:0;color:var(--text-dim,#a1a1a6);margin-top:4px}
.rip .rip-scope{font-size:14px;line-height:1.43;font-weight:400;color:var(--text-dim,#a1a1a6);margin:8px 0 0;max-width:75ch}
.rip h3{display:flex;gap:8px;align-items:baseline;font-size:var(--ds-fs-tile,21px);line-height:1.17;font-weight:600;letter-spacing:0;text-transform:none;color:var(--text-head,#f5f5f7);margin:40px 0 12px}
.rip h3 span{font-size:14px;font-weight:400;color:var(--text-dim,#a1a1a6)}
.rip ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:minmax(0,1fr)}
.rip li{display:grid;grid-template-columns:48px minmax(0,1fr);gap:12px;align-items:start;margin:0;padding:12px 0;border-top:1px solid var(--border,rgba(255,255,255,.08))}
.rip .ci{display:block;width:48px !important;height:67px !important;border-radius:4px;overflow:hidden;background:var(--ds-surface-2,#1d1d1f)}
.rip .ci img{display:block;width:100% !important;height:100% !important;object-fit:cover}
.rip .rr{display:flex;justify-content:space-between;align-items:baseline;gap:12px;min-width:0}
.rip .rr+.rr{margin-top:2px}
.rip .rn{font-size:15px;line-height:1.3;font-weight:600;color:var(--text-head,#f5f5f7);min-width:0;text-wrap:balance}
.rip .rp{font-size:17px;line-height:1.2;font-weight:600;letter-spacing:-.01em;color:var(--text-head,#f5f5f7);white-space:nowrap}
.rip .rs,.rip .rg{font-size:12px;line-height:1.5;font-weight:400;color:var(--text-dim,#a1a1a6);white-space:nowrap}
.rip .rg{text-align:right}
.rip .rg b{font-weight:600;color:var(--text,#d2d2d7)}
.rip .rl{display:inline-flex;align-items:center;min-height:44px;margin:-13px 0;font-size:14px;line-height:1.3;font-weight:400;color:var(--accent,#00ccf5);text-decoration:none;white-space:nowrap}
.rip .rl:hover{text-decoration:underline}
.rip .rip-foot{font-size:12px;line-height:1.5;font-weight:400;color:var(--text-dim,#a1a1a6);margin:24px 0 0;padding-top:16px;border-top:1px solid var(--border,rgba(255,255,255,.08));max-width:none}
.rip .rip-foot span{display:block;max-width:75ch}
@media (min-width:735px){
.rip{padding-top:56px}
.rip .rip-stats{grid-template-columns:repeat(4,minmax(0,1fr));gap:0 24px;margin-top:32px}
.rip .rip-stats dd{font-size:28px}
.rip h3{margin-top:48px}
.rip .rn{font-size:17px}
}
@media (min-width:900px){
.rip ul{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:48px}
.rip li{grid-template-columns:56px minmax(0,1fr);gap:16px}
.rip .ci{width:56px !important;height:78px !important}
}
`;

function block(cfg) {
  const ix = JSON.parse(fs.readFileSync(path.join(ROOT, "data/indices.json"), "utf8"))[cfg.tk];
  const cardFile = JSON.parse(fs.readFileSync(path.join(ROOT, `data/cards/${cfg.tk.toLowerCase()}.json`), "utf8"));
  const graded = JSON.parse(fs.readFileSync(path.join(ROOT, `data/cards/g-${cfg.tk.toLowerCase()}.json`), "utf8"));
  if (!ix || !Array.isArray(ix.basket) || !ix.basket.length) throw new Error(`${cfg.tk}: no basket in data/indices.json`);
  const meta = new Map(cardFile.cards.map((c) => [String(c.num), c]));
  const rows = ix.basket.filter((c) => typeof c.price === "number" && c.asOf).map((c) => {
    const m = meta.get(String(c.num)) || {};
    const g = (graded.cards || {})[String(c.num)] || {};
    const p10 = g.psa10 && typeof g.psa10.m === "number" && g.psa10.m > 0 ? g.psa10.m : null;
    return { num: String(c.num), name: c.name, price: c.price, asOf: c.asOf, q: m.q, img: m.img, p10, gAsOf: p10 ? g.asOf : null };
  }).sort((a, b) => b.price - a.price);
  if (rows.length !== ix.basket.length) throw new Error(`${cfg.tk}: ${ix.basket.length - rows.length} basket card(s) have no dated price`);

  const rawDate = maxDate(rows.map((r) => r.asOf));
  const gDate = maxDate(rows.map((r) => r.gAsOf));
  const under5 = rows.filter((r) => r.price < 5).length;
  const over20 = rows.filter((r) => r.price >= 20).length;
  const over5 = rows.length - under5;
  const top = rows[0];
  const last = Array.isArray(ix.history) && ix.history.length ? ix.history[ix.history.length - 1] : null;
  const chg = last && typeof last.level === "number" && ix.base ? Math.round((last.level / ix.base - 1) * 100) : null;
  const since = ix.baseDate ? `${MONTHS[Number(ix.baseDate.split("-")[1]) - 1]} ${ix.baseDate.split("-")[0]}` : null;
  const tk = cfg.tk.toLowerCase();

  const out = [];
  out.push(`<!-- RIPSHEET:START — the rip sheet (ruling 2026-12-29 B). Generated by tools/build-rip-sheet.mjs from data/indices.json ${cfg.tk}.basket, data/cards/${tk}.json and data/cards/g-${tk}.json. Do not hand-edit. -->`);
  out.push(`<style>${CSS}</style>`);
  out.push(`<section class="rip" id="rip-sheet" data-prices-updated="${rawDate}" aria-label="${attr(cfg.set)} rip sheet">`);
  out.push(`  <p class="rip-eye">Sold prices, ungraded · ${day(rawDate)}</p>`);
  out.push(`  <h2>${esc(cfg.set)} <span>What your cards sell for.</span></h2>`);
  out.push(`  <p class="rip-lead">Find your card below. This sheet covers ${esc(cfg.tracked)}.</p>`);
  out.push(`  <dl class="rip-stats">`);
  out.push(`    <div><dt>Top card</dt><dd>${usd(top.price)}<small>${esc(top.name)} #${top.num}</small></dd></div>`);
  out.push(`    <div><dt>$20 or more</dt><dd>${over20} cards</dd></div>`);
  out.push(`    <div><dt>$5 or more</dt><dd>${over5} cards</dd></div>`);
  if (chg !== null && since) out.push(`    <div><dt>All ${rows.length} since ${since}</dt><dd>${chg < 0 ? "Down" : "Up"} ${Math.abs(chg)}%</dd></div>`);
  out.push(`  </dl>`);
  out.push(`  <p class="rip-scope">${under5} of the ${rows.length} sell under $5 and are not listed. We do not price ${esc(cfg.untracked)} yet, so a card missing here is not automatically bulk.</p>`);
  for (const g of GROUPS) {
    const rs = rows.filter((r) => r.price >= g.min && r.price < g.max);
    if (!rs.length) continue;
    out.push(`  <h3>${g.range} <span>${rs.length} card${rs.length === 1 ? "" : "s"}</span></h3>`);
    out.push(`  <ul>`);
    for (const r of rs) {
      const label = `${r.name} ${r.num}/${cfg.setTotal}`;
      let link = "";
      if (r.price >= 20 && r.q) {
        const u = ebaySearchUrl({ q: r.q, customid: `${tk}-${r.num}-rip`, sacat: SACAT_TCG, av: r.price >= 200 });
        link = `<a class="rl" href="${attr(u)}" target="_blank" rel="noopener sponsored" onclick="if(typeof gtag==='function')gtag('event','click',{event_category:'rip_sheet',event_label:'${tk}-${r.num}'})">eBay listings&nbsp;›</a>`;
      }
      const ph = r.img ? ` data-card-img="${attr(r.img)}"` : "";
      const ten = r.p10 ? `PSA 10 <b>${usd(r.p10)}</b>, ${shortDay(r.gAsOf)}` : `PSA 10: No verified sale`;
      const mult = r.p10 ? `${(r.p10 / r.price).toFixed(1)}× ungraded` : "";
      const third = link || mult ? `<div class="rr">${link || "<span></span>"}<span class="rg">${mult}</span></div>` : "";
      out.push(`    <li><span class="ci"${ph} data-card-name="${attr(label)}" data-card-sub="pokemon" data-card-size="row" data-card-surface="${tk}-rip"></span><div><div class="rr"><span class="rn">${esc(r.name)}</span><span class="rp">${usd(r.price)}</span></div><div class="rr"><span class="rs">#${r.num}/${cfg.setTotal}</span><span class="rg">${ten}</span></div>${third}</div></li>`);
    }
    out.push(`  </ul>`);
  }
  const foot = [`The big price is what the card sells for ungraded, from sold prices as of ${day(rawDate)}.`];
  if (gDate) foot.push(`PSA 10 is the median of recent PSA 10 sold prices, not a single sale, with the date it was read. The × is PSA 10 divided by ungraded.`);
  foot.push(`eBay links open live listings, not sales, and are affiliate links. The full set index is below.`);
  out.push(`  <p class="rip-foot"><span>${foot.join(" ")}</span></p>`);
  out.push(`</section>`);
  out.push(`<!-- RIPSHEET:END -->`);
  return { html: out.join("\n"), n: rows.length, listed: over5 };
}

let changed = 0;
for (const cfg of SETS) {
  const f = path.join(ROOT, cfg.page);
  let html = fs.readFileSync(f, "utf8");
  const b = block(cfg);
  const re = /<!-- RIPSHEET:START[\s\S]*?<!-- RIPSHEET:END -->/;
  let next;
  if (re.test(html)) next = html.replace(re, () => b.html);
  else {
    const anchor = "<!-- LOCALNAV:END -->";
    if (!html.includes(anchor)) throw new Error(`${cfg.page}: no LOCALNAV:END anchor`);
    next = html.replace(anchor, () => anchor + "\n" + b.html);
  }
  if (next !== html) { changed++; if (!DRY) fs.writeFileSync(f, next); }
  console.log(`${cfg.page}: rip sheet ${next !== html ? (DRY ? "would change" : "written") : "unchanged"} (${b.listed} of ${b.n} tracked cards listed)`);
}
console.log(`build-rip-sheet: ${changed} page(s) ${DRY ? "would change" : "changed"}`);
