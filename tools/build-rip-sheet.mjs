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
    tracked: "the 62 secret rares, #183 to #244", untracked: "#1 to #182" },
];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attr = (s) => esc(s).replace(/"/g, "&quot;");
const usd = (n) => "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };
const shortDay = (iso) => { const [, m, d] = iso.split("-").map(Number); return `${MONTHS[m - 1]} ${d}`; };
const maxDate = (xs) => xs.filter(Boolean).sort().pop();

const GROUPS = [
  { id: "chase", label: "Chases", range: "$100 and up", min: 100, max: Infinity },
  { id: "hit", label: "Hits", range: "$20 to $99.99", min: 20, max: 100 },
  { id: "sleeve", label: "Sleeve it", range: "$5 to $19.99", min: 5, max: 20 },
];

const CSS = `
.rip{max-width:1100px;margin:0 auto;padding:18px 16px 8px}
.rip h2{font:600 22px/1.2 var(--ds-font,var(--fb));color:var(--text-head,#fff);margin:0 0 8px}
.rip .rip-lead{font:400 16px/1.45 var(--ds-font,var(--fb));color:var(--text,#e8e8ed);margin:0 0 6px}
.rip .rip-scope{font:400 13px/1.45 var(--ds-font,var(--fb));color:var(--text-dim,#98989d);margin:0 0 14px}
.rip h3{font:600 15px/1.2 var(--ds-font,var(--fb));color:var(--text-head,#fff);margin:18px 0 6px;display:flex;gap:8px;align-items:baseline}
.rip h3 span{font-weight:400;font-size:13px;color:var(--text-dim,#98989d)}
.rip ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--ds-line,rgba(255,255,255,.1))}
.rip li{display:grid;grid-template-columns:44px 1fr auto;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--ds-line,rgba(255,255,255,.1))}
.rip .ci{width:44px;height:62px;border-radius:4px;overflow:hidden;background:var(--ds-surface-2,#1c1c1e);display:block}
.rip .ci img{width:44px;height:62px;object-fit:cover;display:block}
.rip .rn{font:500 15px/1.25 var(--ds-font,var(--fb));color:var(--text-head,#fff)}
.rip .rs{font:400 12px/1.3 var(--ds-font,var(--fb));color:var(--text-dim,#98989d);margin-top:2px}
.rip .rs a{color:var(--accent,#00ccf5);text-decoration:none}
.rip .rp{text-align:right;font:400 12px/1.35 var(--ds-font,var(--fb));color:var(--text-dim,#98989d);white-space:nowrap}
.rip .rp b{display:block;font:600 16px/1.2 var(--ds-font,var(--fb));color:var(--text-head,#fff)}
.rip .rip-foot{font:400 12px/1.5 var(--ds-font,var(--fb));color:var(--text-dim,#98989d);margin:12px 0 0}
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
  out.push(`  <h2>${esc(cfg.set)}: what's worth sleeving</h2>`);
  const lead = [`Top card ${usd(top.price)} (${esc(top.name)} #${top.num}).`, `${over20} cards at $20 or more, ${over5} at $5 or more.`];
  if (chg !== null && since) lead.push(`All ${rows.length} tracked cards together are ${chg < 0 ? "down" : "up"} ${Math.abs(chg)}% since ${since}.`);
  out.push(`  <p class="rip-lead">${lead.join(" ")}</p>`);
  out.push(`  <p class="rip-scope">This sheet covers ${esc(cfg.tracked)}. ${under5} of them sell under $5 and are not listed. We do not price ${esc(cfg.untracked)} yet, so a card missing here is not automatically bulk.</p>`);
  out.push(`  <p class="rip-scope">The big price is what the card sells for ungraded. PSA 10 is the median of recent PSA 10 sold prices, with the date it was read. The × is PSA 10 divided by ungraded.</p>`);
  for (const g of GROUPS) {
    const rs = rows.filter((r) => r.price >= g.min && r.price < g.max);
    if (!rs.length) continue;
    out.push(`  <h3>${g.label} <span>${g.range} · ${rs.length} card${rs.length === 1 ? "" : "s"}</span></h3>`);
    out.push(`  <ul>`);
    for (const r of rs) {
      const label = `${r.name} ${r.num}/${cfg.setTotal}`;
      const sub = [`#${r.num}/${cfg.setTotal}`];
      if (r.price >= 20 && r.q) {
        const u = ebaySearchUrl({ q: r.q, customid: `${tk}-${r.num}-rip`, sacat: SACAT_TCG, av: r.price >= 200 });
        sub.push(`<a href="${attr(u)}" target="_blank" rel="noopener sponsored" onclick="if(typeof gtag==='function')gtag('event','click',{event_category:'rip_sheet',event_label:'${tk}-${r.num}'})">eBay listings</a>`);
      }
      const ph = r.img ? ` data-card-img="${attr(r.img)}"` : "";
      const ten = r.p10
        ? `PSA 10 median ${usd(r.p10)}, ${shortDay(r.gAsOf)}<br>${(r.p10 / r.price).toFixed(1)}× raw`
        : `PSA 10: No verified sale`;
      out.push(`    <li><span class="ci"${ph} data-card-name="${attr(label)}" data-card-sub="pokemon" data-card-size="row" data-card-surface="${tk}-rip"></span><div><div class="rn">${esc(r.name)}</div><div class="rs">${sub.join(" · ")}</div></div><div class="rp"><b>${usd(r.price)}</b>${ten}</div></li>`);
    }
    out.push(`  </ul>`);
  }
  const foot = [`Raw prices are sold prices, ungraded, as of ${day(rawDate)}.`];
  if (gDate) foot.push(`PSA 10 prices are medians of recent sold prices, not single sales.`);
  foot.push(`eBay links open live listings, not sales, and are affiliate links. The full set index is below.`);
  out.push(`  <p class="rip-foot">${foot.join(" ")}</p>`);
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
