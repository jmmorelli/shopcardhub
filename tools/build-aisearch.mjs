#!/usr/bin/env node
// build-aisearch.mjs — AI-Search Hunter (Goal League S1, owner aisearch; Authority: Mo 2026-10-27, Goal League;
// Mo-approved agent-readable-site ruling 2026-10-29, item 1). Opt-in, per-slug: it reads data/aisearch.json (owned)
// and data/indices.json (read-only) and writes ONLY:
//   1. <title>, meta description, og:title, og:description on the pages listed in data/aisearch.json pages{}
//   2. the <!-- AISEARCH:ANSWER:START --> … END block on /indices: a dated answer to "is the Pokémon card market
//      up or down?" plus a plain static table of every live index, in the HTML itself (the /indices board is
//      otherwise rendered client-side, so fetchers that don't run JavaScript saw no index levels); optional
//      answer.crash adds "is it crashing?" (each group's levels against its base-month 100) and answer.links adds
//      plain internal links under the answer; {crash} in a description is that answer's one-line form; optional
//      answer.cards adds a short table of the cards collectors ask about most (raw mark, date, set index 1-month move),
//      each linked to its row in its index page's chase strip
//   3. data/aisearch-llms.txt, the "Questions answered here" block tools/build-llms.mjs puts in llms.txt only
//   4. opt-in per page ("card": <id in cfg.cards>): the <!-- AISEARCH:CARD:START --> … END block, placed just above
//      the page's own <!-- TICKER:START --> index block. One dated sentence: what one card sold for, raw, in each
//      printing named in cfg.cards[id].prints (each a live basket mark, not carried), plus a FAQPage JSON-LD of the
//      same answer. Internal links only (the other printings' index pages, and this page's own chase row).
//      {card} in a description is the page's own printing as one sentence.
//      With "cardEbay": true (P12 Nov 26) the block also carries one eBay link per printing (see cardEbayLinks).
//   5. opt-in per page ("move": {...}, P10 Nov 22): the <!-- AISEARCH:MOVE:START --> … END block, placed just above
//      move.anchor. A dated answer to "have this set's prices dropped?": the index level against its base month, its
//      latest week and month (same horizons as /indices) and its run of falling or rising marks, then a short table of
//      the set's top raw cards (live basket mark, change since that card's previous mark), each row ending in the
//      exact eBay search the page's own index table already carries for that card, re-tagged customid=<page slug>
//      (P9 pattern, chase_click). FAQPage JSON-LD and llms text carry the answer with no eBay URL (R45).
//   6. opt-in per page ("searched": {...}, P11 Nov 24, BET-20261122-1 / O-86): the <!-- AISEARCH:SEARCHED:START --> … END
//      block, placed just above searched.anchor (after the MOVE block when both use the same anchor). A named list (eBay's
//      most-searched Pokémon of 2026, eBay Collected report, Nov 17 2026), one row per Pokémon: the highest-priced raw
//      basket card featuring it in our live Pokémon indices that is marked on the page's own read date, weighted in its
//      level (w ≠ 0), not carried, not under a Price Truth hold, with a sale count (wn, else n30) ≥ 3 and a window, not
//      already a row of the page's MOVE table, and with an eBay search on its own index page. Its last cell is that exact
//      href re-tagged customid=<page slug> (P9 pattern, chase_click). No eligible card → a plain "not in our indices" row.
//      Its question rides in the MOVE block's FAQPage (one FAQPage per page); llms text carries no eBay URL (R45).
//   7. opt-in per page ("sealed": {...}, P13 Dec 1 + P14 Dec 3): the <!-- AISEARCH:SEALED:START --> … END block replaces
//      itself in place (the first wrap is by hand; after that this tool owns it, and the nightly run refreshes it).
//      a) default (P13, O-150): a dated sold-price table for the sealed products the page sells, read from the group
//         sealed.group of sealed.src (data/black-friday.json, the Basket seat's sealed re-read: median, n, first/last sale
//         counted, launch price). Two plain sentences, then one row per product, highest median first; the eBay cell is
//         the page's own existing href (sealed.rows[].ebay, customid = page slug) with the page's GA4 'click' item.
//      b) "kind": "boxes" (P14): one sealed hobby box, read from the row sealed.row of data/boxes.json (the Basket
//         seat's box screener read: sold median, n, window, read date, release price, autos per box). The answer says
//         what the box sold for, what that comes to per auto, and how many cards of the page's own index (sealed.ticker,
//         data/indices.json, same basket rule as the box screener: w ≠ 0, priced) sold for that much, with the mark
//         date. Then one eBay button: the Basket seat's own href for that box (sealed.ebay), re-tagged customid = page
//         slug, GA4 'click' item sealed.item. Under 5 sales the row has no price and the block says so, with no figure.
//      c) "kind": "box" (P15, Dec 6): one sealed Pokémon box, read from product sealed.product of group sealed.group in
//         sealed.src (data/sealed-prices.json, the Basket seat's booster box read: median, n, first/last sale counted,
//         packs per box from the group). The answer says what the box sold for, what that is per pack, and what the
//         priciest raw card of the page's own index (sealed.ticker, w ≠ 0, priced, not carried) sold for on its mark,
//         with the mark date. One eBay button: the Basket seat's own href for that box (sealed.ebay), re-tagged
//         customid = page slug, GA4 'click' item sealed.item. Under 5 sales the block prints no figure.
//      b/c take an optional sealed.more: one plain HTML line under the button (an inbound house link, O-143), no figures.
//      No figure is typed here. llms text carries no eBay URL (R45).
// Every number comes from data/indices.json at build time: a live mark, its date and its n. Nothing here carries
// an eBay URL, a listing price or an ask (R45). Run it after any mark, before tools/build-llms.mjs.
//   node tools/build-aisearch.mjs           write
//   node tools/build-aisearch.mjs --check   exit 1 if any output is stale
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sitemapText, linkablePaths } from './lib/sitemap-files.mjs'; // IX-1: sitemap.xml + sitemap-cards.xml

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://www.shopcardhub.com';
const CHECK = process.argv.includes('--check');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/aisearch.json'), 'utf8'));
const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/indices.json'), 'utf8'));

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDate = s => { const [y, m, d] = s.split('-').map(Number); return `${MON[m - 1]} ${d}, ${y}`; };
const fmtDay = s => { const [, m, d] = s.split('-').map(Number); return `${MON[m - 1]} ${d}`; };
const fmtMonth = s => { const [y, m] = s.split('-').map(Number); return `${MON[m - 1]} ${y}`; };
const usd = n => '$' + Math.round(n).toLocaleString('en-US');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const num = n => (n >= 0 && n <= 10 ? WORD[n] : String(n));
const Num = n => { const w = num(n); return w[0].toUpperCase() + w.slice(1); };
const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%';

// Live tickers, with the same held-mark exclusion and horizon rule as the /indices screener
// (latest live mark vs the latest earlier live mark 6–11 d back for a week, 27–41 d back for a month; live marks only).
const HELD = { SK03: { '2026-10-15': 1 } };
const HZ = { w: [6, 11], m: [27, 41] };
function hz(hist, key) {
  const [lo, hi] = HZ[key];
  if (hist.length < 2) return null;
  const last = hist[hist.length - 1], t1 = Date.parse(last.date);
  for (let i = hist.length - 2; i >= 0; i--) {
    const g = (t1 - Date.parse(hist[i].date)) / 864e5;
    if (g < lo) continue;
    if (g > hi) break;
    return { v: (last.level / hist[i].level - 1) * 100, from: hist[i].date };
  }
  return null;
}
const T = {};
for (const [k, x] of Object.entries(idx)) {
  if (!x || typeof x !== 'object' || x.status !== 'live' || !x.page) continue;
  if (x.model === 'class') continue;
  const H = HELD[k] || {};
  const hist = (x.history || []).filter(r => r && r.date && typeof r.level === 'number' && !H[r.date]);
  if (!hist.length) continue;
  const last = hist[hist.length - 1];
  const bowman = /bowman/i.test(x.name || '') || /^B(OW|B|CB)\d/.test(k);
  const name = bowman ? x.name.replace(/ Index$/, '')
    : x.set ? x.set.replace(/^Pokémon TCG /, '')
    : (x.name || k).replace(/ Chase Index$/, ' (chase cards)').replace(/ Index$/, '');
  T[k] = { k, x, name, page: x.page, last, w: hz(hist, 'w'), m: hz(hist, 'm'),
    n: last.priced ?? (x.basket || []).length, base: x.baseDate ? fmtMonth(x.baseDate) : null };
}
const missing = [...cfg.answer.groups.flatMap(g => g.tickers), ...Object.values(cfg.pages).map(p => p.ticker).filter(Boolean)]
  .filter(t => !T[t]);
if (missing.length) console.log(`note: not live, left out: ${[...new Set(missing)].join(', ')}`);

// ---------- the answer ----------
function dir(up, down, n) {
  if (!n) return null;
  if (down === n) return 'down';
  if (up === n) return 'up';
  if (down / n >= 0.6) return 'mostly down';
  if (up / n >= 0.6) return 'mostly up';
  return 'mixed';
}
const groups = cfg.answer.groups.map(g => {
  const rows = g.tickers.map(t => T[t]).filter(Boolean);
  const moved = rows.filter(r => r.m);
  const up = moved.filter(r => r.m.v > 0.05).length, down = moved.filter(r => r.m.v < -0.05).length;
  const vs = moved.map(r => r.m.v), lo = Math.min(...vs), hi = Math.max(...vs);
  return { ...g, rows, moved, up, down, lo, hi, dir: dir(up, down, moved.length) };
}).filter(g => g.moved.length);

function groupSentence(g) {
  const n = g.moved.length, all = g.rows.length;
  const scope = n === all ? g.label : `${g.label} with a month of marks`;
  const abs = (a, b) => `${Math.min(Math.abs(a), Math.abs(b)).toFixed(1)}% to ${Math.max(Math.abs(a), Math.abs(b)).toFixed(1)}%`;
  if (g.down === n) return n === 1 ? `The one index among the ${scope} fell ${abs(g.lo, g.hi).split(' to ')[0]}.` : `All ${num(n)} ${scope} fell, by ${abs(g.lo, g.hi)}.`;
  if (g.up === n) return n === 1 ? `The one index among the ${scope} rose ${abs(g.lo, g.hi).split(' to ')[0]}.` : `All ${num(n)} ${scope} rose, by ${abs(g.lo, g.hi)}.`;
  const flat = n - g.up - g.down;
  return `Of the ${num(n)} ${scope}, ${num(g.up)} rose and ${num(g.down)} fell${flat ? ` (${num(flat)} flat)` : ''}, from ${sgn(g.lo)} to ${sgn(g.hi)}.`;
}
const head = groups.filter(g => g.key !== 'bowman');
const headline = head.length
  ? 'In the latest month of marks, ' + head.map(g => `${g.short} were ${g.dir}`).join(' and ') + '.'
  : '';
const detail = groups.map(groupSentence).join(' ');
const markDates = [...new Set(groups.flatMap(g => g.moved.map(r => r.last.date)))].sort();
const datesTxt = markDates.length === 1 ? fmtDate(markDates[0])
  : markDates.slice(0, -1).map(fmtDay).join(', ') + ' or ' + fmtDate(markDates[markDates.length - 1]);
const methodWith = d => `Each move compares an index's latest mark (${d}) with its mark 27 to 41 days before. Levels come from dated sold prices and start at 100 in a base month.`;
const method = methodWith(datesTxt);
// On the page the mark dates are <time> elements (machine-readable ISO in datetime=); the year sits in the table summary.
const timeTag = s => `<time datetime="${s}">${fmtDay(s)}</time>`;
const methodHtml = methodWith(markDates.map(timeTag).join(' or ')).replace(/'/g, '&#39;');
const answerText = `${headline} ${detail}`.trim();

// ---------- "is it crashing?" (optional cfg.answer.crash) ----------
// Where each group's indices stand against 100 (the level in each index's own base month), at the latest live mark.
// A level, not a call: below 100 means under its base month, above means over it. Every figure is a live mark.
const pct2 = v => Math.abs(v).toFixed(1) + '%';
const spanOf = rows => { const b = rows.map(r => r.x.baseDate).filter(Boolean).sort(); if (!b.length) return null;
  return b[0] === b[b.length - 1] ? fmtMonth(b[0]) : `${fmtMonth(b[0])} to ${fmtMonth(b[b.length - 1])}`; };
let crash = null;
if (cfg.answer.crash) {
  const cg = cfg.answer.crash.groups.map(key => {
    const g = cfg.answer.groups.find(x => x.key === key);
    if (!g) throw new Error('crash group not in answer.groups: ' + key);
    const rows = g.tickers.map(t => T[t]).filter(Boolean);
    const lv = rows.map(r => r.last.level), lo = Math.min(...lv), hi = Math.max(...lv);
    return { ...g, rows, lo, hi, below: lv.filter(v => v < 100).length, above: lv.filter(v => v > 100).length, span: spanOf(rows) };
  }).filter(g => g.rows.length);
  const cDates = [...new Set(cg.flatMap(g => g.rows.map(r => r.last.date)))].sort();
  const cWhen = cDates.length === 1 ? `On ${fmtDate(cDates[0])}` : `At marks from ${fmtDay(cDates[0])} to ${fmtDate(cDates[cDates.length - 1])}`;
  const range = g => `${g.lo.toFixed(2)} to ${g.hi.toFixed(2)}`;
  // On the page the date is a <time> element with no year (as in the method line; the year sits in the table summary).
  const cWhenHtml = cDates.length === 1 ? `On <time datetime="${cDates[0]}">${fmtDay(cDates[0])}</time>`
    : `At marks from <time datetime="${cDates[0]}">${fmtDay(cDates[0])}</time> to <time datetime="${cDates[cDates.length - 1]}">${fmtDay(cDates[cDates.length - 1])}</time>`;
  const MARK = '\u0000WHEN\u0000';
  const long = cg.map((g, i) => {
    const n = g.rows.length, all = n === 1 ? `The one index among the ${g.label}` : `All ${num(n)} ${g.label}`;
    const pre = i === 0 ? `${MARK}, ` : '';
    const lc = s => (pre ? s[0].toLowerCase() + s.slice(1) : s);
    if (g.below === n) return pre + lc(`${all} stood below 100, at ${range(g)}, which puts each ${pct2(100 - g.hi)} to ${pct2(100 - g.lo)} under its base month (${g.span}).`);
    if (g.above === n) return pre + lc(`${all} stood above 100, at ${range(g)}, against base months from ${g.span}.`);
    return pre + lc(`Of the ${num(n)} ${g.label}, ${num(g.above)} stood above 100 and ${num(g.below)} below, at ${range(g)} (base months ${g.span}).`);
  }).join(' ');
  const short = cg.map((g, i) => {
    const n = g.rows.length, w = i === 0 ? 'their base-month level of 100' : 'theirs';
    if (g.below === n) return `all ${num(n)} ${i === 0 ? g.label : g.short} sat ${pct2(100 - g.hi)} to ${pct2(100 - g.lo)} under ${w}`;
    if (g.above === n) return `all ${num(n)} ${i === 0 ? g.label : g.short} sat ${pct2(g.lo - 100)} to ${pct2(g.hi - 100)} over ${w}`;
    return `${num(g.above)} of ${num(n)} ${i === 0 ? g.label : g.short} sat over ${w} and ${num(g.below)} under`;
  });
  const tail = ` 100 is each index's level in its own base month, and every level comes from dated sold prices.`;
  crash = {
    q: cfg.answer.crash.question,
    text: long.replace(MARK, cWhen) + tail,
    html: esc(long + tail).replace(MARK, cWhenHtml).replace(/'/g, '&#39;'),
    desc: `${cWhen}, ${short.join(', and ')}.`,
  };
}

// ---------- one card across printings (optional cfg.cards, opt-in per page via pages[slug].card) ----------
// Every figure is the card's live basket mark in each printing's index: price, asOf and window from data/indices.json.
// A print whose index is not live, whose card is missing, unpriced or carried is left out; under two prints, no block
// (a card configured with one print only — a modern card printed in one set — needs that one print live).
function cardAcross(id) {
  const c = (cfg.cards || {})[id];
  if (!c) throw new Error('unknown card answer: ' + id);
  const prints = c.prints.map(p => {
    const r = T[p.ticker];
    if (!r) return null;
    const b = (r.x.basket || []).find(b => String(b.num) === String(c.num) && b.name === c.name);
    if (!b || b.carried || b.ptHold || typeof b.price !== 'number' || !b.asOf || !b.win) return null;
    return { ...p, r, b };
  }).filter(Boolean);
  const single = c.prints.length === 1;
  if (prints.length < (single ? 1 : 2)) return null;
  const dates = [...new Set(prints.map(p => p.b.asOf))].sort();
  const wins = [...new Set(prints.map(p => p.b.win))];
  const same = dates.length === 1;
  const list = ps => ps.map((p, i) => `${ps.length > 1 && i === ps.length - 1 ? 'and ' : ''}${usd(p.b.price)}${p.as ? ' ' + p.as : ''}${same ? '' : ` (${'\u0000D' + p.b.asOf + '\u0000'})`}`).join(ps.length > 2 ? ', ' : ' ');
  const hi = prints.reduce((a, p) => (p.b.price > a.b.price ? p : a)), lo = prints.reduce((a, p) => (p.b.price < a.b.price ? p : a));
  const x = hi.b.price / lo.b.price;
  const an = w => (/^[aeiou]/i.test(w) ? 'an' : 'a');
  const ratio = x >= 3 ? ` ${an(hi.label).replace(/^a/, 'A')} ${hi.label} copy sold for about ${Math.round(x)} times ${an(lo.label)} ${lo.label} one.` : '';
  const win = wins.length === 1 ? `the last ${wins[0]} days` : 'its window';
  const body = `${same ? '\u0000D' + dates[0] + '\u0000, a' : 'A'} raw ${c.title} sold for a median of ${list(prints)}. ${single ? 'That is the median of its' : 'Each figure is the median of that printing\'s'} ungraded sales over ${win}.${single ? '' : ratio}`;
  const withDates = (s, f) => s.replace(/\u0000D(\d{4}-\d{2}-\d{2})\u0000/g, (_, d) => f(d));
  return {
    c, prints,
    text: withDates(body, d => (same ? `On ${fmtDate(d)}` : fmtDate(d))),
    html: withDates(esc(body), d => (same ? `On <time datetime="${d}">${fmtDay(d)}</time>` : `<time datetime="${d}">${fmtDay(d)}</time>`)),
    one: t => { const p = prints.find(p => p.ticker === t); return p ? `A raw ${single ? '' : p.label + ' '}${c.title} sold for a median ${usd(p.b.price)} on ${fmtDate(p.b.asOf)}.` : ''; },
  };
}
function heldPrint(id, ticker) {
  const c = (cfg.cards || {})[id], r = T[ticker]; if (!c || !r) return false;
  const b = (r.x.basket || []).find(b => String(b.num) === String(c.num) && b.name === c.name);
  return !!(b && b.ptHold);
}
// P12 (Nov 26), opt-in per page ("cardEbay": true): the answer itself carries one eBay link per printing, so the reader
// who got the price can open live listings without scrolling. Each href is copied from that printing's own index page
// (chase variant first, else the plain row), re-tagged customid=<this page slug> (P9 pattern), chase_click item
// <slug>:answer-<ticker>. A link carries no price; a printing whose mark is held still gets its link. No href → no link.
function cardEbayLinks(c, ticker, slug) {
  const order = [...c.prints].sort((a, b) => (a.ticker === ticker ? -1 : b.ticker === ticker ? 1 : 0));
  const links = order.map(p => {
    const r = T[p.ticker]; if (!r || !r.page) return null;
    const f = path.join(ROOT, r.page.replace(/^\//, '') + '.html'); if (!fs.existsSync(f)) return null;
    const html = fs.readFileSync(f, 'utf8'), tk = p.ticker.toLowerCase(), nm = String(c.num).toLowerCase();
    const m = html.match(new RegExp(`href="(https://www\\.ebay\\.com/sch/i\\.html\\?[^"]*customid=${tk}-${nm}-chase)"`))
      || html.match(new RegExp(`href="(https://www\\.ebay\\.com/sch/i\\.html\\?[^"]*customid=${tk}-${nm})"`));
    if (!m) return null;
    const href = m[1].replace(/&amp;/g, '&').replace(/customid=[^&"]*/, 'customid=' + slug);
    const label = c.prints.length > 1 ? p.label : `${c.name} #${c.num}`;
    return `<a href="${esc(href)}" target="_blank" rel="noopener sponsored" title="${esc(`${label} ${c.title}`)}, live eBay listings" onclick="if(typeof gtag==='function')gtag('event','chase_click',{item:'${esc(slug)}:answer-${esc(tk)}',page:location.pathname})" style="display:inline-flex;align-items:center;min-height:32px;padding:4px 10px;margin:0 6px 6px 0;border:1px solid var(--bd,#23303d);border-radius:6px;font-size:13px;line-height:1.3;color:var(--ac);text-decoration:none;white-space:nowrap;">${esc(label)} on eBay&nbsp;&rsaquo;</a>`;
  }).filter(Boolean);
  if (!links.length) return '';
  return `<p style="font-size:13px;line-height:1.5;color:var(--tx);max-width:72ch;margin:0 0 2px;">Live eBay listings for this card:</p>\n<p style="margin:0 0 4px;display:flex;flex-wrap:wrap;">${links.join('')}</p>`;
}
function cardBlock(id, ticker, slug, withEbay) {
  const a = cardAcross(id);
  if (!a) return null;
  const here = a.prints.find(p => p.ticker === ticker);
  const others = a.prints.filter(p => p.ticker !== ticker);
  const ebayLine = withEbay ? cardEbayLinks(a.c, ticker, slug) : '';
  const hereTxt = withEbay && ebayLine
    ? (here && a.prints.length > 1 ? `This page is the ${esc(here.label)} print. ` : '')
    : here ? `${a.prints.length > 1 ? `This page is the ${esc(here.label)} print. ` : ''}<a href="#${esc(ticker.toLowerCase())}-chase">${esc(a.c.name)}'s row and its eBay links are just below</a>. ` : '';
  const otherTxt = others.length ? `Other prints: ${others.map(p => `<a href="${esc(p.r.page)}">${esc(p.label)} (${esc(p.ticker)})</a>`).join(' · ')}.` : '';
  const faq = { '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: [{ '@type': 'Question', name: a.c.question, acceptedAnswer: { '@type': 'Answer', text: `${a.text}${a.c.tell ? ' ' + a.c.tell : ''}` } }] };
  return `<!-- AISEARCH:CARD:START — built by tools/build-aisearch.mjs from data/indices.json + data/aisearch.json (AI-Search Hunter). Do not hand-edit. -->
<div class="wrap"><section id="card-answer" aria-labelledby="aisc-q" style="margin:12px 0 0;padding:12px 14px;border:1px solid var(--bd,#23303d);border-radius:8px;scroll-margin-top:80px;">
<h2 id="aisc-q" style="font-size:16px;line-height:1.3;margin:0 0 6px;color:var(--th);text-wrap:balance;">${esc(a.c.question)}</h2>
<p style="font-size:15px;line-height:1.55;color:var(--th);max-width:72ch;margin:0 0 6px;text-wrap:pretty;">${a.html.replace(/'/g, '&#39;')}</p>${a.c.tell ? `\n<details style="margin:0 0 6px;"><summary style="cursor:pointer;font-size:13px;line-height:1.5;color:var(--ac);min-height:24px;">${esc(a.c.tellLabel || 'How to tell the prints apart')}</summary><p style="font-size:13px;line-height:1.5;color:var(--tx);max-width:72ch;margin:4px 0 0;">${esc(a.c.tell)}</p></details>` : ''}
${[ebayLine, (hereTxt + otherTxt).trim() ? `<p style="font-size:13px;line-height:1.5;color:var(--tx);max-width:72ch;margin:0;">${(hereTxt + otherTxt).trim()}</p>` : ''].filter(Boolean).join('\n')}
</section></div>
<script type="application/ld+json">${JSON.stringify(faq).replace(/</g, '\\u003c')}</script>
<!-- AISEARCH:CARD:END -->`;
}

// ---------- "have this set's prices dropped?" (optional pages[slug].move, P10 Nov 22) ----------
// Every figure is a live mark from data/indices.json: the level, its week and month moves (hz), the run of consecutive
// marks in one direction, and each listed card's basket price against its own previous mark (prevPrice/prevAsOf).
// A card that is missing, carried, held, unpriced or has no eBay search on the page is left out; under three, no table.
const pct1 = v => Math.abs(v).toFixed(1) + '%';
function moveAnswer(slug, p) {
  const r = T[p.ticker], mv = p.move;
  if (!r) return null;
  const H = HELD[r.k] || {};
  const hist = (r.x.history || []).filter(h => h && h.date && typeof h.level === 'number' && !H[h.date]);
  let run = 0, dirn = 0;
  for (let i = hist.length - 1; i > 0; i--) {
    const d = Math.sign(hist[i].level - hist[i - 1].level);
    if (!d || (dirn && d !== dirn)) break;
    dirn = d; run++;
  }
  const from = hist[hist.length - 1 - run];
  const lv = r.last.level, base = r.base || 'its base month';
  const lead = r.m ? (r.m.v < -0.05 ? 'Yes.' : r.m.v > 0.05 ? 'No, not in the latest month.' : 'Not by much in the latest month.') : '';
  const vsBase = lv < 100 ? `${pct1(100 - lv)} below` : lv > 100 ? `${pct1(lv - 100)} above` : 'level with';
  const D = s => '\u0000D' + s + '\u0000';
  const vb = h => (h.v < -0.05 ? 'fell' : h.v > 0.05 ? 'rose' : 'held within'), parts = [];
  if (r.m) parts.push({ v: vb(r.m), t: `${pct1(r.m.v)} in the latest month (from ${D(r.m.from)})` });
  if (r.w) parts.push({ v: vb(r.w), t: `${pct1(r.w.v)} in the latest week (from ${D(r.w.from)})` });
  const moves = parts.length ? ' It ' + parts.map((x, i) => (i && x.v === parts[i - 1].v ? x.t : `${x.v} ${x.t}`)).join(' and ') + '.' : '';
  const runTxt = run >= 3 ? ` It has ${dirn < 0 ? 'fallen' : 'risen'} at each of its last ${num(run)} marks, from ${from.level.toFixed(2)} on ${D(from.date)}.` : '';
  const body = `${lead ? lead + ' ' : ''}On ${D(r.last.date)} the ${mv.setName} index (${r.k}) stood at ${lv.toFixed(2)}, ${vsBase} its ${base} release-month level of 100.${moves}${runTxt}`;
  const withDates = (s, f) => s.replace(/\u0000D(\d{4}-\d{2}-\d{2})\u0000/g, (_, d) => f(d));
  const text = withDates(body, fmtDate);
  const html = withDates(esc(body), d => `<time datetime="${d}">${fmtDay(d)}</time>`).replace(/'/g, '&#39;');
  // the top cards: live raw basket marks, each with the page's own raw eBay search for that card
  const page = fs.readFileSync(path.join(ROOT, slug + '.html'), 'utf8');
  const rows = (mv.cards || []).map(c => {
    const b = (r.x.basket || []).find(b => String(b.num) === String(c.num) && b.name === c.name);
    if (!b || b.carried || b.ptHold || typeof b.price !== 'number' || !b.asOf || !b.win) return null;
    if (b.asOf !== r.last.date) return null; // one read date per block (R35)
    const m = page.match(new RegExp(`href="(https://www\\.ebay\\.com/sch/i\\.html\\?[^"]*customid=${c.cid}(?:-chase)?)"`));
    if (!m) return null;
    const ebay = m[1].replace(/&amp;/g, '&').replace(/customid=[^&"]*/, 'customid=' + slug);
    const chg = typeof b.prevPrice === 'number' && b.prevPrice > 0 && b.prevAsOf ? { v: (b.price / b.prevPrice - 1) * 100, from: b.prevAsOf } : null;
    return { ...c, b, ebay, chg };
  }).filter(Boolean);
  const showTable = rows.length >= 3;
  const lineOf = x => `${x.label} ${usd2(x.b.price)}`;
  const cardsText = showTable ? ` On the same day the top raw cards sold for a median of: ${rows.map(lineOf).join('; ')} (each the median of that card's ungraded sales over the last ${rows[0].b.win} days).` : '';
  const tr = rows.map(x => {
    const ch = x.chg ? `<span class="${x.chg.v > 0.05 ? 'up' : x.chg.v < -0.05 ? 'dn' : 'fl'}">${sgn(x.chg.v)}</span><small>from <time datetime="${x.chg.from}">${fmtDay(x.chg.from)}</time></small>` : '<span class="fl">new</span>';
    return `<tr><td class="nm">${esc(x.label)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</td><td class="px">${usd2(x.b.price)}</td><td class="ch">${ch}</td><td class="go"><a href="${esc(x.ebay)}" target="_blank" rel="noopener sponsored" title="${esc(x.label)}, live eBay listings" onclick="if(typeof gtag==='function')gtag('event','chase_click',{item:'${esc(slug)}:${esc(x.cid)}',page:location.pathname})">eBay&nbsp;&rsaquo;</a></td></tr>`;
  }).join('\n');
  const sq = SEARCHED[slug];
  const faq = { '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: [{ '@type': 'Question', name: mv.question, acceptedAnswer: { '@type': 'Answer', text: text + cardsText } }]
      .concat(sq ? [{ '@type': 'Question', name: sq.q, acceptedAnswer: { '@type': 'Answer', text: sq.text } }] : []) };
  const block = `<!-- AISEARCH:MOVE:START — built by tools/build-aisearch.mjs from data/indices.json + data/aisearch.json (AI-Search Hunter). Do not hand-edit. -->
<style>
  .aism-wrap{max-width:1060px;margin:28px auto 0;padding:0 24px}
  .aism{background:var(--bg2);border:1px solid var(--border2);border-left:3px solid var(--gold);padding:18px 22px 16px;scroll-margin-top:80px}
  .aism h2{font-family:var(--fd);font-size:clamp(20px,2.8vw,28px);font-weight:900;text-transform:uppercase;color:var(--text-head);line-height:1.1;margin:0 0 10px;text-wrap:balance}
  .aism-a{font-size:15px;line-height:1.6;color:var(--text);margin:0 0 12px;max-width:72ch;text-wrap:pretty}
  .aism-l{font-size:13px;line-height:1.5;color:var(--text-dim);margin:0 0 6px;max-width:72ch}
  .aism-t{width:100%;max-width:640px;border-collapse:collapse;font-size:13.5px;font-variant-numeric:tabular-nums}
  .aism-t th{font-family:var(--fm);font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:var(--text-dim);text-align:left;padding:6px 8px;border-bottom:1px solid var(--border);font-weight:700}
  .aism-t th.r,.aism-t td.px,.aism-t td.ch{text-align:right}
  .aism-t td{padding:9px 8px;border-bottom:1px solid var(--border);vertical-align:top;color:var(--text)}
  .aism-t small{display:block;font-size:11px;color:var(--text-dim);margin-top:2px}
  .aism-t td.px{font-family:var(--fd);font-size:17px;font-weight:800;color:var(--text-head);white-space:nowrap}
  .aism-t td.ch{white-space:nowrap}
  .aism-t .dn{color:var(--red)} .aism-t .up{color:var(--green)} .aism-t .fl{color:var(--text-dim)}
  .aism-t td.go{text-align:right;white-space:nowrap}
  .aism-t td.go a{font-family:var(--fm);font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--gold);display:inline-block;min-height:24px;line-height:24px;transition:opacity .15s}
  .aism-t td.go a:hover{opacity:.8} .aism-t td.go a:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
  @media (max-width:720px){.aism-wrap{padding:0 16px}.aism{padding:16px 14px 12px}.aism-t{font-size:12.5px}.aism-t th,.aism-t td{padding:8px 5px}.aism-t td.px{font-size:15px}}
</style>
<div class="aism-wrap"><section class="aism" id="price-drop" aria-labelledby="aism-q">
<h2 id="aism-q">${esc(mv.question)}</h2>
<p class="aism-a">${html}</p>${showTable ? `
<p class="aism-l">${esc(mv.lead)}</p>
<div style="overflow-x:auto;"><table class="aism-t">
<thead><tr><th scope="col">Card</th><th scope="col" class="r">Raw median</th><th scope="col" class="r">Last mark</th><th scope="col" aria-label="eBay listings"></th></tr></thead>
<tbody>
${tr}
</tbody></table></div>` : ''}
</section></div>
<script type="application/ld+json">${JSON.stringify(faq).replace(/</g, '\\u003c')}</script>
<!-- AISEARCH:MOVE:END -->`;
  return { block, text: text + cardsText, q: mv.question };
}
// ---------- a named list of Pokémon, one priced card each (optional pages[slug].searched, P11 Nov 24) ----------
const SITEMAP = sitemapText(ROOT);
const LINKABLE = linkablePaths(ROOT);   // Dec 30 2026: sitemap URLs plus the static card pages (out of search, still linked)
const slugify = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ROW_CAP = 60; // the sold source caps its table at 60 rows: a count at the cap prints as "60+"
function searchedAnswer(slug, p) {
  const sr = p.searched, home = T[p.ticker];
  if (!home) return null;
  const day = home.last.date; // one read date per page (R35): rows must be marked on the page's own date
  const skip = new Set((p.move && p.move.cards || []).map(c => `${p.ticker}|${c.num}`));
  const pages = {};
  const pageOf = r => (pages[r.k] ??= fs.readFileSync(path.join(ROOT, r.page.replace(/^\//, '') + '.html'), 'utf8'));
  const pool = Object.values(T).filter(r => !/bowman/i.test(r.x.name || '') && !/^B(OW|B|CB)\d/.test(r.k) && r.x.set && /^Pokémon TCG /.test(r.x.set));
  const rows = sr.pokemon.map(pk => {
    const re = new RegExp(`\\b${pk.name}\\b`);
    const cands = [];
    for (const r of pool) for (const b of r.x.basket || []) if (re.test(b.name || '')) cands.push({ r, b });
    cands.sort((a, b) => (b.b.price || 0) - (a.b.price || 0));
    const pick = cands.find(({ r, b }) => {
      if (b.carried || b.ptHold || b.heldMove || b.w === 0 || typeof b.price !== 'number' || !b.win || b.asOf !== day) return false;
      const n = b.wn ?? b.n30; if (typeof n !== 'number' || n < 3) return false;
      if (skip.has(`${r.k}|${b.num}`) || (sr.exclude || []).includes(`${r.k}|${b.num}`)) return false;
      return true;
    });
    if (!pick) return { pk, none: cands.length ? 'none-eligible' : 'none' };
    const { r, b } = pick, tk = r.k.toLowerCase(), nm = String(b.num).toLowerCase();
    const html = pageOf(r);
    const m = html.match(new RegExp(`href="(https://www\\.ebay\\.com/sch/i\\.html\\?[^"]*customid=${tk}-${nm}-chase)"`))
      || html.match(new RegExp(`href="(https://www\\.ebay\\.com/sch/i\\.html\\?[^"]*customid=${tk}-${nm})"`));
    if (!m) return { pk, none: 'none-eligible' };
    const ebay = m[1].replace(/&amp;/g, '&').replace(/customid=[^&"]*/, 'customid=' + slug);
    const setName = r.x.set.replace(/^Pokémon TCG /, '').replace(/ \(set \+ 25th-anniversary promos\)$/, '');
    const cslug = `card-${slugify(b.name)}-${slugify(b.num)}-${slugify(setName)}`;
    const card = fs.existsSync(path.join(ROOT, cslug + '.html')) && LINKABLE.has('/' + cslug) ? '/' + cslug : null;
    const n = b.wn ?? b.n30;
    return { pk, r, b, ebay, card, setName, n: n >= ROW_CAP ? `${ROW_CAP}+` : String(n), label: `${setName} ${b.name} #${b.num}` };
  });
  const got = rows.filter(x => !x.none);
  if (got.length < 3) return null;
  const names = sr.pokemon.map(x => x.name);
  const list = names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  const intro = `${sr.source.replace('{list}', list)}`;
  const lineOf = x => x.none ? `${x.pk.name}: not in our indices yet` : `${x.pk.name}, ${x.label}, ${usd2(x.b.price)} (median of ${x.n} sales over ${x.b.win} days)`;
  const text = `${intro} On ${fmtDate(day)}, the highest-priced raw card of each in our Pokémon indices with at least three sales in its window sold for: ${rows.map(lineOf).join('; ')}.`;
  const tr = rows.map(x => {
    if (x.none) return `<tr><td class="nm"><b>${esc(x.pk.name)}</b><small>Not in our indices yet</small></td><td class="px"></td><td class="go"></td></tr>`;
    const cid = 'searched-' + slugify(x.pk.name);
    const nameLink = `<a href="${esc(x.card || x.r.page)}">${esc(x.label)}</a>`;
    const idxLink = x.card ? ` · <a href="${esc(x.r.page)}">${esc(x.r.k)} index</a>` : ` · ${esc(x.r.k)} index`;
    return `<tr><td class="nm"><b>${esc(x.pk.name)}</b><small>${nameLink}${idxLink}</small></td><td class="px">${usd2(x.b.price)}<small>${esc(x.n)} sales · ${x.b.win} days</small></td><td class="go"><a href="${esc(x.ebay)}" target="_blank" rel="noopener sponsored" title="${esc(x.label)}, live eBay listings" onclick="if(typeof gtag==='function')gtag('event','chase_click',{item:'${esc(slug)}:${esc(cid)}',page:location.pathname})">eBay&nbsp;&rsaquo;</a></td></tr>`;
  }).join('\n');
  const answerHtml = `${esc(intro)} On <time datetime="${day}">${fmtDay(day)}</time>, here is what the highest-priced raw card of each in our Pokémon indices sold for.`.replace(/'/g, '&#39;');
  const block = `<!-- AISEARCH:SEARCHED:START — built by tools/build-aisearch.mjs from data/indices.json + data/aisearch.json (AI-Search Hunter). Do not hand-edit. -->
<style>.aiss .aism-t td.px small{font-family:var(--fm);font-weight:400;letter-spacing:0}.aiss .aism-t td.nm small a{color:var(--text-dim);text-decoration:underline;text-underline-offset:2px}.aiss .aism-t td.nm b{color:var(--text-head)}</style>
<div class="aism-wrap"><section class="aism aiss" id="most-searched" aria-labelledby="aiss-q">
<h2 id="aiss-q">${esc(sr.question)}</h2>
<p class="aism-a">${answerHtml}</p>
<p class="aism-l">${esc(sr.lead)}</p>
<div style="overflow-x:auto;"><table class="aism-t">
<thead><tr><th scope="col">Pokémon · card</th><th scope="col" class="r">Raw median</th><th scope="col" aria-label="eBay listings"></th></tr></thead>
<tbody>
${tr}
</tbody></table></div>
</section></div>
<!-- AISEARCH:SEARCHED:END -->`;
  return { block, text, q: sr.question };
}
const SEARCHED = {};
const usd2 = n => (n >= 1000 ? usd(n) : '$' + n.toFixed(2));
const MOVES = {};

// ---------- /indices block ----------
const cell = h => (h ? `<span class="${h.v > 0.05 ? 'up' : h.v < -0.05 ? 'dn' : 'fl'}">${sgn(h.v)}</span>` : '<span class="fl">not yet</span>');

// ---------- the cards collectors ask about most (optional cfg.answer.cards) ----------
// One row per named card: its live raw basket mark (price, asOf, window) in that ticker's index, and the index's own
// 1-month move. A card whose index is not live, or whose basket row is missing, carried, unpriced or has no window,
// is left out; under three rows, no table. The card links to its row in the index page's chase strip when that strip
// carries it (customid=<tk>-<num>-chase in the page), else to the page. A last cell carries that chase row's own eBay
// search re-tagged customid=indices (P9); the FAQ JSON-LD and llms text carry no eBay URL (R45).
let asked = null;
if (cfg.answer.cards) {
  const ac = cfg.answer.cards;
  const rows = ac.rows.map(c => {
    const r = T[c.ticker];
    if (!r) return null;
    const b = (r.x.basket || []).find(b => String(b.num) === String(c.num) && b.name === c.name);
    if (!b || b.carried || b.ptHold || typeof b.price !== 'number' || !b.asOf || !b.win) return null;
    const tk = c.ticker.toLowerCase(), n = String(c.num).toLowerCase();
    const page = fs.readFileSync(path.join(ROOT, r.page.replace(/^\//, '') + '.html'), 'utf8');
    const href = page.includes(`customid=${tk}-${n}-chase`) && page.includes(`id="${tk}-chase"`) ? `${r.page}#${tk}-chase` : r.page;
    // P9 (Nov 19): the same eBay search the chase row carries (its exact href, read from the page), re-tagged
    // customid=indices so the click lands on /indices. No new link family: same URL shape, chase_click event.
    const m = page.match(new RegExp(`href="(https://www\\.ebay\\.com/sch/i\\.html\\?[^"]*customid=${tk}-${n}-chase)"`));
    const ebay = m ? m[1].replace(/&amp;/g, '&').replace(/customid=[^&"]*/, 'customid=indices') : null;
    return { ...c, r, b, href, ebay, cid: `${tk}-${n}` };
  }).filter(Boolean);
  if (rows.length >= 3) {
    const dates = [...new Set(rows.map(x => x.b.asOf))].sort();
    const lineOf = x => `${x.name} #${x.num} ${x.label}, ${usd(x.b.price)}`;
    const when = dates.length === 1 ? `On ${fmtDate(dates[0])}` : `At marks from ${fmtDate(dates[0])} to ${fmtDate(dates[dates.length - 1])}`;
    const text = `${when}, the raw (ungraded) median sold prices were: ${rows.map(lineOf).join('; ')}. Each is the median of that card's ungraded sales over its index's window (30 or 90 days).`;
    const tr = rows.map(x => `<tr><td class="nm"><a href="${esc(x.href)}">${esc(x.name)} #${esc(x.num)}</a><span style="display:block;color:var(--tx);font-size:11px;letter-spacing:0;">${esc(x.label)}</span></td><td class="lv">${usd(x.b.price)}<span style="display:block;color:var(--dim);font-size:11px;">${x.b.win} days</span></td><td><time datetime="${x.b.asOf}">${fmtDay(x.b.asOf)}</time></td><td>${cell(x.r.m)}</td><td>${x.ebay ? `<a href="${esc(x.ebay)}" target="_blank" rel="noopener sponsored" title="${esc(x.name)} #${esc(x.num)} ${esc(x.label)}, live eBay listings" onclick="if(typeof gtag==='function')gtag('event','chase_click',{item:'indices:${esc(x.cid)}',page:location.pathname})">eBay&nbsp;&rsaquo;</a>` : ''}</td></tr>`).join('\n');
    asked = {
      q: ac.question, text,
      html: `\n<h3 id="aisa-cards" style="font-size:15px;margin:12px 0 4px;color:var(--th);scroll-margin-top:80px;">${esc(ac.question)}</h3>
<p style="font-size:13px;line-height:1.5;color:var(--tx);max-width:72ch;margin:0 0 6px;">${esc(ac.lead)}</p>
<style>#aisa-cards-t th,#aisa-cards-t td{padding-left:6px;padding-right:6px}#aisa-cards-t td.nm{white-space:normal}</style>
<div style="overflow-x:auto;margin:0 0 10px;"><table id="aisa-cards-t">
<thead><tr><th scope="col">Card</th><th scope="col" style="text-align:right">Raw median</th><th scope="col" style="text-align:right">Marked</th><th scope="col" style="text-align:right">1 month</th><th scope="col" aria-label="eBay listings"></th></tr></thead>
<tbody>
${tr}
</tbody></table></div>`,
    };
  }
}
const listed = new Set();
const sections = cfg.answer.sections.map(s => ({ label: s.label, rows: s.tickers.map(t => T[t]).filter(Boolean) }));
sections.forEach(s => s.rows.forEach(r => listed.add(r.k)));
const extra = Object.values(T).filter(r => !listed.has(r.k));
if (extra.length) sections.push({ label: 'Other indices', rows: extra });
const total = sections.reduce((a, s) => a + s.rows.length, 0);
const yearOf = markDates.length ? markDates[markDates.length - 1].slice(0, 4) : '';
const th = 'style="text-align:right"';
const table = sections.map(s =>
  `<tr><th colspan="6" scope="colgroup" style="text-align:left;padding:12px 10px 6px;color:var(--th);font-size:11px;letter-spacing:1px;text-transform:uppercase;">${esc(s.label)}</th></tr>\n` +
  s.rows.map(r => `<tr><td class="nm"><a href="${esc(r.page)}">${esc(r.k)}</a> <span style="color:var(--tx)">${esc(r.name)}</span></td><td class="lv">${r.last.level.toFixed(2)}</td><td><time datetime="${r.last.date}">${fmtDay(r.last.date)}</time></td><td>${cell(r.w)}</td><td>${cell(r.m)}</td><td>${r.n}</td></tr>`).join('\n')
).join('\n');
const faq = {
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: [{ '@type': 'Question', name: cfg.answer.question,
    acceptedAnswer: { '@type': 'Answer', text: `${answerText} ${method}` } }]
    .concat(crash ? [{ '@type': 'Question', name: crash.q, acceptedAnswer: { '@type': 'Answer', text: crash.text } }] : [])
    .concat(asked ? [{ '@type': 'Question', name: asked.q, acceptedAnswer: { '@type': 'Answer', text: asked.text } }] : []),
};
const crashHtml = crash ? `\n<h3 id="aisa-crash" style="font-size:15px;margin:12px 0 4px;color:var(--th);">${esc(crash.q)}</h3>\n<p style="font-size:15px;line-height:1.55;color:var(--th);max-width:72ch;margin:0 0 8px;">${crash.html}</p>` : '';
const linksHtml = (cfg.answer.links || []).map(l => `\n<p style="font-size:13px;line-height:1.5;color:var(--tx);max-width:72ch;margin:0 0 10px;">${esc(l.lead)} <a href="${esc(l.href)}">${esc(l.text)}</a>.</p>`).join('');
const block = `<!-- AISEARCH:ANSWER:START — built by tools/build-aisearch.mjs from data/indices.json + data/aisearch.json (AI-Search Hunter). Do not hand-edit. -->
<section class="panel" id="market-answer" aria-labelledby="aisa-q" style="scroll-margin-top:80px;">
<h2 id="aisa-q">${esc(cfg.answer.question)}</h2>
<p style="font-size:15px;line-height:1.55;color:var(--th);max-width:72ch;margin:0 0 8px;">${esc(answerText)}</p>
<p style="font-size:12px;line-height:1.5;color:var(--dim);max-width:72ch;margin:0 0 10px;">${methodHtml} <a href="/how-prices-work">How the indices are priced</a>.</p>${crashHtml}${asked ? asked.html : ''}${linksHtml}
<details><summary style="cursor:pointer;font-size:13px;color:var(--ac);">All ${total} indices in one plain table, dated (${yearOf})</summary>
<div style="overflow-x:auto;margin-top:8px;"><table>
<thead><tr><th scope="col">Index</th><th scope="col" ${th}>Level</th><th scope="col" ${th}>Marked</th><th scope="col" ${th}>1 week</th><th scope="col" ${th}>1 month</th><th scope="col" ${th}>Cards</th></tr></thead>
<tbody>
${table}
</tbody></table></div>
<p style="font-size:11px;color:var(--dim);margin-top:6px;">Level 100 = the index's base month. Cards = cards priced at that mark. "Not yet" means the live record is shorter than the window.</p>
</details>
</section>
<script type="application/ld+json">${JSON.stringify(faq).replace(/</g, '\\u003c')}</script>
<!-- AISEARCH:ANSWER:END -->`;

// ---------- head tags ----------
// {since}: level vs 100 at the base month ("down 42.2%"); {cost}: one raw copy of each priced card at the mark;
// {month}: the screener's 1M move (" It moved down 21.7% in the latest month."), empty when the record is too short.
const moveWord = v => (v > 0.05 ? 'up ' : v < -0.05 ? 'down ' : 'flat at ') + Math.abs(v).toFixed(1) + '%';
function fill(s, r, p = {}) {
  // Price Truth hold (Nov 18 2026, tools/lib/pt-holds.mjs): the page's own print held (ptHold) → the {card} sentence is dropped, not thrown.
  if (/\{card\}/.test(s) && p.card && r && heldPrint(p.card, r.k)) s = s.replace(/\{card\}\s*/g, '');
  if (/\{card\}/.test(s)) { const a = p.card && r ? cardAcross(p.card) : null; const t = a ? a.one(r.k) : ''; if (!t) throw new Error((r ? r.k : '?') + ': {card} used but no live card answer for this ticker'); s = s.replace(/\{card\}/g, t); }
  if (/\{crash\}/.test(s)) { if (!crash) throw new Error('{crash} used but answer.crash is not set'); s = s.replace(/\{crash\}/g, crash.desc); }
  if (!r) return s;
  const cost = typeof r.last.basketValue === 'number' ? usd(r.last.basketValue) : null;
  if (/\{cost\}/.test(s) && !cost) throw new Error(r.k + ': {cost} used but the mark has no basketValue');
  return s.replace(/\{level\}/g, r.last.level.toFixed(2)).replace(/\{date\}/g, fmtDate(r.last.date))
    .replace(/\{priced\}/g, String(r.n)).replace(/\{base\}/g, r.base || 'the base month')
    .replace(/\{since\}/g, moveWord(r.last.level - 100)).replace(/\{cost\}/g, cost || '')
    .replace(/\{month\}/g, r.m ? ` It moved ${moveWord(r.m.v)} in the latest month (from ${fmtDate(r.m.from)}).` : '');
}
function setHead(html, p) {
  const r = p.ticker ? T[p.ticker] : null;
  if (p.ticker && !r) return html;
  const title = esc(p.title), desc = esc(fill(p.description, r, p));
  const once = (h, re, rep) => { if (!re.test(h)) throw new Error('head tag not found: ' + re); return h.replace(re, rep); };
  html = once(html, /<title>[^<]*<\/title>/, `<title>${title} | ShopCardHub</title>`);
  html = once(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${desc}">`);
  html = once(html, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${title}">`);
  if (/<meta property="og:description" content="[^"]*">/.test(html))
    html = html.replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${desc}">`);
  // Opt-in ("ld": true): the page's own hand-written WebPage JSON-LD gets the same name and description, and its
  // "about" names this page's index (some pages were copied from another index's template and named it instead).
  if (p.ld) {
    const RE = /<script type="application\/ld\+json">(\{"@context": ?"https:\/\/schema\.org", ?"@type": ?"WebPage"[^<]*)<\/script>/;
    const m = html.match(RE);
    if (!m) throw new Error('WebPage JSON-LD not found for ' + (p.ticker || p.title));
    const ld = JSON.parse(m[1]);
    ld.name = p.title;
    ld.description = fill(p.description, r, p);
    if (r) ld.about = { '@type': 'Thing', name: `${r.k} · ${r.x.name}` };
    html = html.replace(RE, () => `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`);
  }
  return html;
}

// ---------- AISEARCH:SEALED (P13 Dec 1, P14 Dec 3) ----------
const SEALED = {};
const px2 = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function sealedAnswer(slug, p) {
  const c = p.sealed;
  const src = JSON.parse(fs.readFileSync(path.join(ROOT, c.src), 'utf8'));
  const g = (src.groups || []).find(x => x.id === c.group);
  if (!g) throw new Error(slug + ': sealed group ' + c.group + ' not found in ' + c.src);
  const rows = c.rows.map(r => ({ r, x: g.products.find(q => q.id === r.id) }))
    .filter(o => o.x && typeof o.x.price === 'number' && o.x.n >= 3 && o.x.asOf)
    .sort((a, b) => b.x.price - a.x.price);
  if (!rows.length) throw new Error(slug + ': no sealed row has a dated median with n >= 3');
  const launch = g.launch && typeof g.launch.price === 'number' ? g.launch.price : null;
  const dates = [...new Set(rows.map(o => o.x.asOf))].sort();
  const last = dates[dates.length - 1];
  const px = px2;
  const mult = n => (launch ? (n / launch).toFixed(1) : null);
  const win = x => (x.from && x.from !== x.asOf ? `${timeTag(x.from)}&ndash;${timeTag(x.asOf)}` : timeTag(x.asOf));
  const [a, b] = rows;
  const on = dates.length === 1 ? 'On ' + timeTag(last) : 'In the latest reads (' + dates.map(timeTag).join(' and ') + ')';
  const onTxt = dates.length === 1 ? 'On ' + fmtDate(last) : 'In the latest reads (' + dates.map(fmtDate).join(' and ') + ')';
  const s1 = launch ? `Both boxes launched at ${px(launch)}.` : '';
  const s2h = b
    ? `${on} the ${a.r.label} box sold for a median <strong>${px(a.x.price)}</strong> across ${a.x.n} eBay sales and the ${b.r.label} box for <strong>${px(b.x.price)}</strong> across ${b.x.n}${launch ? `, ${mult(a.x.price)} and ${mult(b.x.price)} times launch` : ''}.`
    : `${on} the ${a.r.label} box sold for a median <strong>${px(a.x.price)}</strong> across ${a.x.n} eBay sales${launch ? `, ${mult(a.x.price)} times launch` : ''}.`;
  const s2t = b
    ? `${onTxt} the ${c.productName} (${a.r.label}) sold for a median ${px(a.x.price)} across ${a.x.n} eBay sales and the ${b.r.label} box for ${px(b.x.price)} across ${b.x.n}${launch ? `, ${mult(a.x.price)} and ${mult(b.x.price)} times launch` : ''}.`
    : `${onTxt} the ${c.productName} (${a.r.label}) sold for a median ${px(a.x.price)} across ${a.x.n} eBay sales.`;
  const trs = rows.map(({ r, x }) => `        <tr><td><b>${esc(r.label)}</b><small>${esc(r.sub)}${launch ? ` &middot; launch ${px(launch)}` : ''}</small></td><td class="num">${px(x.price)}</td><td>${x.n} sales<small>${win(x)}</small></td><td><a class="upc-go" href="${r.ebay}" target="_blank" rel="noopener sponsored" onclick="if(typeof gtag==='function')gtag('event','click',{item:'${esc(r.item)}',page:location.pathname})">eBay &rarr;</a></td></tr>`).join('\n');
  const block = `<!-- AISEARCH:SEALED:START — built by tools/build-aisearch.mjs from ${c.src} + data/aisearch.json (AI-Search Hunter). Do not hand-edit. -->
<style>
  .upc-wrap { max-width:1060px; margin:28px auto 0; padding:0 24px; }
  .upc { background:var(--bg2); border:1px solid var(--border2); border-left:3px solid var(--gold); padding:22px 24px 18px; }
  .upc h2 { font-family:var(--fd); font-size:clamp(22px,3.2vw,32px); font-weight:900; text-transform:uppercase; color:var(--text-head); line-height:1.08; margin:0 0 10px; }
  .upc-k { font-family:var(--fm); font-size:10px; font-weight:700; letter-spacing:2.2px; text-transform:uppercase; color:var(--gold); margin-bottom:6px; }
  .upc-a { font-size:15px; line-height:1.6; color:var(--text); margin:0 0 14px; max-width:760px; }
  .upc-t { width:100%; border-collapse:collapse; font-size:13.5px; }
  .upc-t th { font-family:var(--fm); font-size:10px; letter-spacing:1.4px; text-transform:uppercase; color:var(--text-dim); text-align:left; padding:6px 8px; border-bottom:1px solid var(--border); font-weight:700; }
  .upc-t td { padding:10px 8px; border-bottom:1px solid var(--border); vertical-align:top; color:var(--text); }
  .upc-t td small { display:block; font-size:11px; color:var(--text-dim); margin-top:2px; }
  .upc-t .num { font-family:var(--fd); font-size:18px; font-weight:800; color:var(--green); white-space:nowrap; }
  .upc-go { display:inline-block; min-height:32px; line-height:32px; font-family:var(--fm); font-size:11px; font-weight:700; letter-spacing:1px; text-transform:uppercase; white-space:nowrap; }
  .upc-fine { font-size:11.5px; color:var(--text-dim); line-height:1.6; margin:12px 0 0; }
  @media (max-width:720px) { .upc-wrap { padding:0 16px; } .upc { padding:18px 14px 14px; } .upc-t { font-size:12.5px; } .upc-t th, .upc-t td { padding:8px 5px; } .upc-t .num { font-size:16px; } }
</style>
<div class="upc-wrap" id="${esc(c.id)}">
  <div class="upc" role="region" aria-label="${esc(c.productName)} sold prices" data-prices-updated="${last}">
    <div class="upc-k">${esc(c.eyebrow)} &middot; eBay sold prices read ${timeTag(last)}</div>
    <h2>${esc(c.h2)}</h2>
    <p class="upc-a">${s1 ? s1 + ' ' : ''}${s2h}</p>
    <table class="upc-t">
      <thead><tr><th>Box</th><th>Sold median</th><th>Sales &middot; dated</th><th></th></tr></thead>
      <tbody>
${trs}
      </tbody>
    </table>
    <p class="upc-fine">${c.fine}</p>
  </div>
</div>
<!-- AISEARCH:SEALED:END -->`;
  return { block, text: `${s1 ? s1 + ' ' : ''}${s2t} ${c.holds || ''}`.trim(), last };
}

// P14 (Dec 3): one hobby box from data/boxes.json, set against the page's own index (see header 7b).
function boxAnswer(slug, p) {
  const c = p.sealed;
  const src = JSON.parse(fs.readFileSync(path.join(ROOT, c.src), 'utf8'));
  const r = (src.rows || []).find(x => x.id === c.row);
  if (!r) throw new Error(slug + ': box row ' + c.row + ' not found in ' + c.src);
  const s = r.sold || {};
  const ok = typeof s.median === 'number' && s.median > 0 && s.n >= 5 && s.from && s.to && s.read;
  const msrp = r.msrp && typeof r.msrp.value === 'number' ? r.msrp.value : null;
  const autos = r.hits && r.hits.autos > 0 ? r.hits.autos : null;
  const ix = idx[c.ticker];
  const bk = ix ? (ix.basket || []).filter(x => x.w !== 0 && x.price > 0) : [];
  const mark = bk.map(x => x.asOf).filter(Boolean).sort().at(-1);
  const top = bk.slice().sort((a, b) => b.price - a.price)[0];
  let h = '', t = '', stamp = s.read || src.read;
  const readDay = stamp;
  if (ok) {
    const ratio = msrp ? s.median / msrp : null;
    const vs = ratio == null ? '' : ratio >= 1.05 ? `${ratio.toFixed(1)} times its ${px2(msrp)} release-day price` : ratio <= 0.95 ? `${Math.round((1 - ratio) * 100)}% under its ${px2(msrp)} release-day price` : `about its ${px2(msrp)} release-day price`;
    h = `A sealed ${esc(c.productName)} sold for a median <strong>${px2(s.median)}</strong> on eBay across ${s.n} sales, ${timeTag(s.from)} to ${timeTag(s.to)}${vs ? ', ' + vs : ''}.`;
    t = `A sealed ${c.productName} sold for a median ${px2(s.median)} on eBay across ${s.n} sales from ${fmtDay(s.from)} to ${fmtDate(s.to)} (read ${fmtDate(s.read)})${vs ? ', ' + vs : ''}.`;
    if (autos && bk.length >= 10 && mark && top) {
      const per = s.median / autos;
      const k = bk.filter(x => x.price >= per).length;
      const kk = k === 0 ? 'none' : String(k);
      const nm = `${top.name} #${String(top.num).replace(/^#/, '')}`;
      h += ` With ${autos} autos in each box, that comes to about <strong>${usd(per)}</strong> an auto. On our ${timeTag(mark)} mark, ${kk} of the ${bk.length} ${esc(c.cardsName)} in ${esc(c.ticker)} sold for a median that high${k === 0 ? '' : ' or higher'}; the priciest, ${esc(nm)}, sold for ${px2(top.price)}.`;
      t += ` With ${autos} autos in each box, that is about ${usd(per)} an auto; on ${fmtDate(mark)}, ${kk} of the ${bk.length} ${c.cardsName} in our ${c.ticker} index sold for a median that high${k === 0 ? '' : ' or higher'} (the priciest, ${nm}, ${px2(top.price)}).`;
      if (mark < stamp) stamp = mark;
    }
  } else {
    h = `We don't have enough dated sales of the sealed ${esc(c.productName)} to print a price yet.`;
  }
  const block = `<!-- AISEARCH:SEALED:START — built by tools/build-aisearch.mjs from ${c.src} + data/indices.json + data/aisearch.json (AI-Search Hunter). Do not hand-edit. -->
<style>
  .aisb-wrap { max-width:1060px; margin:24px auto 0; padding:0 24px; }
  .aisb { background:var(--ds-surface-1,#161617); border-radius:var(--ds-radius,18px); padding:20px 24px; font:400 15px/1.5 var(--ds-font,system-ui,sans-serif); color:var(--text,#d2d2d7); }
  .aisb-k { font-size:12px; font-weight:600; line-height:1.33; color:var(--text-dim,#a1a1a6); margin:0 0 4px; }
  .aisb h2 { font-size:clamp(19px,2.4vw,24px); font-weight:700; line-height:1.2; color:var(--text-head,#f5f5f7); margin:0 0 8px; text-transform:none; letter-spacing:0; }
  .aisb-a { margin:0 0 14px; max-width:72ch; }
  .aisb-a strong { color:var(--text-head,#f5f5f7); }
  .aisb-go { display:inline-flex; align-items:center; justify-content:center; min-height:44px; padding:0 20px; border-radius:980px; background:var(--accent,#00ccf5); color:#000 !important; font-size:14px; font-weight:600; white-space:nowrap; }
  .aisb-go:hover { background:#5cdcf8; text-decoration:none; }
  .aisb-fine { margin:12px 0 0; font-size:12px; line-height:1.5; color:var(--text-dim,#a1a1a6); }
${c.more ? '  .aisb-more { margin:14px 0 0; font-size:14px; line-height:1.5; }\n' : ''}  @media (max-width:760px) { .aisb-wrap { padding:0 16px; } .aisb { padding:16px; } .aisb-go { width:100%; } }
</style>
<div class="aisb-wrap" id="${esc(c.id)}">
  <div class="aisb" role="region" aria-label="${esc(c.productName)} sold price" data-prices-updated="${stamp}">
    <div class="aisb-k">${esc(c.eyebrow)} &middot; eBay sold prices read ${timeTag(readDay)}${stamp !== readDay ? ` &middot; card mark ${timeTag(stamp)}` : ''}</div>
    <h2>${esc(c.h2)}</h2>
    <p class="aisb-a">${h}</p>
    <a class="aisb-go" href="${c.ebay}" target="_blank" rel="noopener sponsored" onclick="if(typeof gtag==='function')gtag('event','click',{item:'${esc(c.item)}',page:location.pathname})">${esc(c.button)}</a>${c.more ? `
    <p class="aisb-more">${c.more}</p>` : ''}
    <p class="aisb-fine">${c.fine}</p>
  </div>
</div>
<!-- AISEARCH:SEALED:END -->`;
  return { block, text: ok ? t : null, last: stamp };
}

// P15 (Dec 6): one sealed Pokémon box from a groups file (data/sealed-prices.json), set against the page's own index (header 7c).
function oneBoxAnswer(slug, p) {
  const c = p.sealed;
  const src = JSON.parse(fs.readFileSync(path.join(ROOT, c.src), 'utf8'));
  const g = (src.groups || []).find(x => x.id === c.group);
  if (!g) throw new Error(slug + ': sealed group ' + c.group + ' not found in ' + c.src);
  const x = (g.products || []).find(q => q.id === c.product);
  if (!x) throw new Error(slug + ': sealed product ' + c.product + ' not found in ' + c.src);
  const ok = typeof x.price === 'number' && x.price > 0 && x.n >= 5 && x.asOf;
  const packs = typeof g.packs === 'number' && g.packs > 0 ? g.packs : null;
  const ix = idx[c.ticker];
  const bk = ix ? (ix.basket || []).filter(b => b.w !== 0 && b.price > 0 && !b.carried) : [];
  const top = bk.slice().sort((a, b) => b.price - a.price)[0];
  const mark = top && top.asOf;
  let h = '', t = '', stamp = typeof src.read === 'string' ? src.read : x.asOf;
  const readDay = stamp;
  if (ok) {
    const win = x.from && x.from !== x.asOf;
    h = `A sealed ${esc(c.productName)} sold for a median <strong>${usd2(x.price)}</strong> on eBay across ${x.n} sales${win ? `, ${timeTag(x.from)} to ${timeTag(x.asOf)}` : ` on ${timeTag(x.asOf)}`}.`;
    t = `A sealed ${c.productName} sold for a median ${usd2(x.price)} on eBay across ${x.n} sales${win ? ` from ${fmtDay(x.from)} to ${fmtDate(x.asOf)}` : ` on ${fmtDate(x.asOf)}`}${typeof src.read === 'string' ? ` (read ${fmtDate(src.read)})` : ''}.`;
    if (packs) {
      h += ` With ${packs} packs in the box, that is about <strong>${px2(x.price / packs)}</strong> a pack.`;
      t += ` With ${packs} packs in the box, that is about ${px2(x.price / packs)} a pack.`;
    }
    if (top && mark && bk.length >= 10) {
      const nm = `${top.name} #${String(top.num).replace(/^#/, '')}`;
      const cmp = x.price > top.price ? 'one sealed box sold for more than one raw copy of that card' : x.price < top.price ? 'one raw copy of that card sold for more than a sealed box' : 'a sealed box and one raw copy of that card sold for the same';
      h += ` On our ${timeTag(mark)} mark, the priciest raw card in ${esc(c.ticker)}, ${esc(nm)}, sold for ${usd2(top.price)}, so ${cmp}.`;
      t += ` On ${fmtDate(mark)}, the priciest raw card in our ${c.ticker} index, ${nm}, sold for ${usd2(top.price)}, so ${cmp}.`;
      if (mark < stamp) stamp = mark;
    }
  } else {
    h = `We don't have enough dated sales of the sealed ${esc(c.productName)} to print a price yet.`;
  }
  const block = `<!-- AISEARCH:SEALED:START — built by tools/build-aisearch.mjs from ${c.src} + data/indices.json + data/aisearch.json (AI-Search Hunter). Do not hand-edit. -->
<style>
  .aisb-wrap { max-width:1060px; margin:24px auto 0; padding:0 24px; }
  .aisb { background:var(--ds-surface-1,#161617); border-radius:var(--ds-radius,18px); padding:20px 24px; font:400 15px/1.5 var(--ds-font,system-ui,sans-serif); color:var(--text,#d2d2d7); }
  .aisb-k { font-size:12px; font-weight:600; line-height:1.33; color:var(--text-dim,#a1a1a6); margin:0 0 4px; }
  .aisb h2 { font-size:clamp(19px,2.4vw,24px); font-weight:700; line-height:1.2; color:var(--text-head,#f5f5f7); margin:0 0 8px; text-transform:none; letter-spacing:0; }
  .aisb-a { margin:0 0 14px; max-width:72ch; }
  .aisb-a strong { color:var(--text-head,#f5f5f7); }
  .aisb-go { display:inline-flex; align-items:center; justify-content:center; min-height:44px; padding:0 20px; border-radius:980px; background:var(--accent,#00ccf5); color:#000 !important; font-size:14px; font-weight:600; white-space:nowrap; }
  .aisb-go:hover { background:#5cdcf8; text-decoration:none; }
  .aisb-fine { margin:12px 0 0; font-size:12px; line-height:1.5; color:var(--text-dim,#a1a1a6); }
${c.more ? '  .aisb-more { margin:14px 0 0; font-size:14px; line-height:1.5; }\n' : ''}  @media (max-width:760px) { .aisb-wrap { padding:0 16px; } .aisb { padding:16px; } .aisb-go { width:100%; white-space:normal; text-align:center; } }
</style>
<div class="aisb-wrap" id="${esc(c.id)}">
  <div class="aisb" role="region" aria-label="${esc(c.productName)} sold price" data-prices-updated="${stamp}">
    <div class="aisb-k">${esc(c.eyebrow)} &middot; eBay sold prices read ${timeTag(readDay)}${stamp !== readDay ? ` &middot; card mark ${timeTag(stamp)}` : ''}</div>
    <h2>${esc(c.h2)}</h2>
    <p class="aisb-a">${h}</p>
    <a class="aisb-go" href="${c.ebay}" target="_blank" rel="noopener sponsored" onclick="if(typeof gtag==='function')gtag('event','click',{item:'${esc(c.item)}',page:location.pathname})">${esc(c.button)}</a>${c.more ? `
    <p class="aisb-more">${c.more}</p>` : ''}
    <p class="aisb-fine">${c.fine}</p>
  </div>
</div>
<!-- AISEARCH:SEALED:END -->`;
  return { block, text: ok ? t : null, last: stamp };
}

const out = new Map();
for (const [slug, p] of Object.entries(cfg.pages)) {
  const f = path.join(ROOT, slug + '.html');
  let html = fs.readFileSync(f, 'utf8');
  html = setHead(html, p);
  if (p.sealed) {
    const RE = /<!-- AISEARCH:SEALED:START[\s\S]*?<!-- AISEARCH:SEALED:END -->/;
    if (!RE.test(html)) throw new Error(slug + ': sealed needs an AISEARCH:SEALED block in place (first wrap is by hand)');
    const a = p.sealed.kind === 'boxes' ? boxAnswer(slug, p) : p.sealed.kind === 'box' ? oneBoxAnswer(slug, p) : sealedAnswer(slug, p);
    SEALED[slug] = a;
    html = html.replace(RE, () => a.block);
  }
  if (slug === 'indices') {
    const RE = /<!-- AISEARCH:ANSWER:START[\s\S]*?<!-- AISEARCH:ANSWER:END -->/;
    if (RE.test(html)) html = html.replace(RE, () => block);
    else {
      const anchor = '<!-- SCREENER:';
      if (!html.includes(anchor)) throw new Error('indices.html: no SCREENER anchor for the first insert');
      html = html.replace(anchor, () => block + '\n' + anchor);
    }
  }
  if (p.card || /<!-- AISEARCH:CARD:START/.test(html)) {
    const RE = /<!-- AISEARCH:CARD:START[\s\S]*?<!-- AISEARCH:CARD:END -->\n?/;
    html = html.replace(RE, '');
    const blk = p.card && p.ticker ? cardBlock(p.card, p.ticker, slug, p.cardEbay === true) : null;
    if (blk) {
      const anchor = `<!-- ${p.ticker}:START -->`;
      if (html.split(anchor).length !== 2) throw new Error(slug + ': expected one ' + anchor + ' anchor for the card answer');
      html = html.replace(anchor, () => blk + '\n' + anchor);
    }
  }
  html = html.replace(/<!-- AISEARCH:SEARCHED:START[\s\S]*?<!-- AISEARCH:SEARCHED:END -->\n?/, '');
  const sa = p.searched ? searchedAnswer(slug, p) : null;
  if (p.searched && !p.move) throw new Error(slug + ': searched needs the move block (it carries the styles and the FAQPage)');
  if (sa) SEARCHED[slug] = sa;
  if (p.move || /<!-- AISEARCH:MOVE:START/.test(html)) {
    const RE = /<!-- AISEARCH:MOVE:START[\s\S]*?<!-- AISEARCH:MOVE:END -->\n?/;
    html = html.replace(RE, '');
    const a = p.move ? moveAnswer(slug, p) : null;
    if (a) {
      MOVES[slug] = a;
      const anchor = p.move.anchor;
      if (html.split(anchor).length !== 2) throw new Error(slug + ': expected one ' + anchor + ' anchor for the move answer');
      html = html.replace(anchor, () => a.block + '\n' + anchor);
    }
  }
  if (sa) {
    const anchor = p.searched.anchor;
    if (html.split(anchor).length !== 2) throw new Error(slug + ': expected one ' + anchor + ' anchor for the searched answer');
    html = html.replace(anchor, () => sa.block + '\n' + anchor);
  }
  // Opt-in ("articleModified": true): the page's hand-written Article JSON-LD dateModified follows its read date.
  if (p.articleModified && T[p.ticker]) {
    const RE = /("@type":\s?"Article"[^<]*?"dateModified":\s?")\d{4}-\d{2}-\d{2}(")/;
    if (!RE.test(html)) throw new Error(slug + ': Article dateModified not found');
    html = html.replace(RE, (_, a, b) => a + T[p.ticker].last.date + b);
  }
  out.set(f, html);
}

// ---------- llms.txt question block ----------
function tickerAnswer(r) {
  const cost = typeof r.last.basketValue === 'number' ? `; one copy of each card came to about ${usd(r.last.basketValue)}` : '';
  const m = r.m ? ` Over the latest month it moved ${sgn(r.m.v)} (from ${fmtDate(r.m.from)}).` : '';
  return `The ${r.k} index stood at ${r.last.level.toFixed(2)} on ${fmtDate(r.last.date)} (100 = ${r.base || 'base month'}), across ${r.n} cards on dated sold prices${cost}.${m}`;
}
const llms = ['## Questions answered here'];
for (const q of cfg.llms) {
  if (q.answer === 'market') { llms.push(`- [${q.q}](${SITE}${q.page}): ${answerText} ${method}`); continue; }
  if (q.answer === 'crash') { if (crash) llms.push(`- [${q.q}](${SITE}${q.page}): ${crash.text}`); continue; }
  if (q.answer === 'cards') { if (asked) llms.push(`- [${q.q}](${SITE}${q.page}): ${asked.text}`); continue; }
  if (typeof q.answer === 'string' && q.answer.startsWith('move:')) {
    const a = MOVES[q.answer.slice(5)];
    if (a) llms.push(`- [${q.q}](${SITE}${q.page}): ${a.text}`);
    continue;
  }
  if (typeof q.answer === 'string' && q.answer.startsWith('sealed:')) {
    const a = SEALED[q.answer.slice(7)];
    if (a && a.text) llms.push(`- [${q.q}](${SITE}${q.page}): ${a.text}`);
    continue;
  }
  if (typeof q.answer === 'string' && q.answer.startsWith('searched:')) {
    const a = SEARCHED[q.answer.slice(9)];
    if (a) llms.push(`- [${q.q}](${SITE}${q.page}): ${a.text}`);
    continue;
  }
  if (typeof q.answer === 'string' && q.answer.startsWith('card:')) {
    const a = cardAcross(q.answer.slice(5));
    if (a) llms.push(`- [${q.q}](${SITE}${q.page}): ${a.text}${a.c.tell ? ' ' + a.c.tell : ''}`);
    continue;
  }
  const r = T[q.ticker];
  if (!r) continue;
  // Optional: q.page points the question at another owned page; q.lead is a plain sentence before the dated answer.
  llms.push(`- [${q.q}](${SITE}${q.page || r.page}): ${q.lead ? q.lead + ' ' : ''}${tickerAnswer(r)}`);
}
// Optional pointer to the machine-readable feed (tools/build-index-feed.mjs), one line, only if the file exists.
if (cfg.feed && fs.existsSync(path.join(ROOT, cfg.feed.path.replace(/^\//, ''))))
  llms.push(`- ${cfg.feed.text} → [${cfg.feed.path}](${SITE}${cfg.feed.path})`);
out.set(path.join(ROOT, 'data/aisearch-llms.txt'), llms.join('\n') + '\n');

let stale = 0;
for (const [f, body] of out) {
  const cur = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  if (cur === body) continue;
  stale++;
  if (CHECK) console.log('stale: ' + path.relative(ROOT, f)); else fs.writeFileSync(f, body);
}
console.log(`build-aisearch: ${Object.keys(T).length} live indices, ${out.size} files, ${stale} ${CHECK ? 'stale' : 'written'}`);
if (CHECK && stale) process.exit(1);
