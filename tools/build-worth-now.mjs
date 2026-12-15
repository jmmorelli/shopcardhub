#!/usr/bin/env node
// build-worth-now.mjs — the current sold marks on the hand-written "worth" pages (Build Loop, Nov 26 2026 · QUEUE Q-003,
// price lane exceptions 2026-11-16 → 11-23, filed four weeks running).
//
// Why: /gengar-ex-worth, /mega-darkrai-ex-worth, /charizard-ex-worth, /moonbreon-worth, /van-gogh-pikachu-worth and
// /pitch-black-set-guide printed October medians in their title, meta and first answer, 5–31% off the market. Those figures
// were typed. This tool owns them now: each lead answer is baked from the repo's marks files, dated, with its sale count.
//
// Sources (never typed, never an ask):
//   raw     data/feed/sold-marks.json (nightly sold feed: 30-day median, n30, feed day) for the card's path; else the ticker's
//           data/indices.json basket row when it stores n30 (price, n30, asOf).
//   graded  data/cards/g-<tk>.json psa10 / psa9 (30-day median m, n, asOf). A held or missing cell is left out, never guessed.
// A card with no raw mark carrying n prints no figure: the lead says so and points to the dated table (Q-003 fallback).
//
// Writes, per page: the lead between <!-- WORTH:NOW:START --> / <!-- WORTH:NOW:END --> (the first run wraps the page's
// p.q-answer, or the dated sentence in the PB guide's hero), plus the <title>, meta description, og:/twitter: title and
// description and the h1 figure where CONFIG gives a template. Idempotent. Re-run after a mark: node tools/build-worth-now.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(REPO, f), "utf8");
const CHECK = process.argv.includes("--check");

const MS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const day = (d) => { const [y, m, dd] = String(d).slice(0, 10).split("-"); return `${MS[+m - 1]} ${+dd}, ${y}`; };
const mon = (d) => { const [y, m] = String(d).slice(0, 10).split("-"); return `${MS[+m - 1]} ${y}`; };
const m2 = (v) => "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const m0 = (v) => "$" + Math.round(v).toLocaleString("en-US");

const CONFIG = [
  { page: "gengar-ex-worth.html", tk: "AH26", num: "284", path: "pokemon-ascended-heroes/mega-gengar-ex-284",
    intro: "The Gengar ex people mean &mdash; Mega Gengar ex 284/217, the Special Illustration Rare from Ascended Heroes &mdash;",
    drop: [/<b>These comps are from Oct 2026 and the card has moved since\.<\/b> /],
    // Q-059 (GAPS P90, KB run 44): the dated table's marked rows bake like Q-055; the rest keep their Oct 9 read
    table: { oct: "Oct 9, 2026", notes: false, rows: {
      "Mega Gengar ex 284/217": ["AH26", "284", "pokemon-ascended-heroes/mega-gengar-ex-284"],
      "Mega Gengar ex 269/217": ["AH26", "269", "pokemon-ascended-heroes/mega-gengar-ex-269"],
      "Gengar ex 154/128": ["TH26", "154", null],
      "Gengar ex 090/128": ["TH26", "90", null] } } },
  { page: "mega-darkrai-ex-worth.html", tk: "PB26", num: "116", path: "pokemon-pitch-black/mega-darkrai-ex-116",
    intro: "The Mega Darkrai ex people mean &mdash; 116/084, the Special Illustration Rare from Pitch Black &mdash;",
    drop: [/ These comps are from October and the card has moved since: today's mark for 116\/084 is on (<a [^>]*>its card page<\/a>)\./],
    // Q-059 (GAPS P90): first table only (the Raw Trend table below it is a dated Sep 25–Oct 10 read and is left alone)
    table: { oct: "Oct 4, 2026", notes: false, scope: "first", rows: {
      "Mega Darkrai ex 116/084": ["PB26", "116", "pokemon-pitch-black/mega-darkrai-ex-116"],
      "Mega Darkrai ex 120/084": ["PB26", "120", "pokemon-pitch-black/mega-darkrai-ex-120"],
      "Mega Darkrai ex 101/084": ["PB26", "101", "pokemon-pitch-black/mega-darkrai-ex-101"] } } },
  { page: "charizard-ex-worth.html", tk: "SV151", num: "199", path: "pokemon-scarlet-&-violet-151/charizard-ex-199",
    intro: "A raw (ungraded) Charizard ex 199/165, the Special Illustration Rare from Pokémon 151,",
    drop: [/ These comps are from October and 199\/165 has moved since: today's mark is on (<a [^>]*>its card page<\/a>)\./],
    table: { oct: "Oct 8, 2026", rows: {
      "Charizard ex 199/165": ["SV151", "199", "pokemon-scarlet-&-violet-151/charizard-ex-199"],
      "Charizard ex 183/165": ["SV151", "183", "pokemon-scarlet-&-violet-151/charizard-ex-183"],
      "Charizard ex 006/165": ["SV151", "6", "pokemon-scarlet-&-violet-151/charizard-ex-6"],
      "Mega Charizard X ex 125/094": ["PF25", "125", "pokemon-phantasmal-flames/mega-charizard-x-ex-125"],
      "Mega Charizard X ex 130/094": ["PF25", "130", "pokemon-phantasmal-flames/mega-charizard-x-ex-130"],
      "Mega Charizard Y ex 294/217": ["AH26", "294", "pokemon-ascended-heroes/mega-charizard-y-ex-294"] } },
    meta: (r) => `A raw Charizard ex 199/165 (Pokémon 151 SIR) sold for a ${m2(r.raw.m)} median across ${r.raw.n} sales in the 30 days to ${day(r.raw.d)}${r.p10 ? `; PSA 10 ${m2(r.p10.m)} (${r.p10.n} dated sales)` : ""}${r.p9 ? `, PSA 9 ${m2(r.p9.m)} (${r.p9.n})` : ""}. Eighteen Charizard ex cards priced from sold comps, plus the index each sits in.` },
  { page: "moonbreon-worth.html", tk: "EVS21", num: "215", path: "pokemon-evolving-skies/umbreon-vmax-215",
    intro: "Moonbreon &mdash; the Umbreon VMAX alternate art, 215/203, Evolving Skies &mdash;",
    // Q-059 (GAPS P90): English Evolving Skies rows bake from EVS21; the Japanese, Korean and Brilliant Stars rows keep Oct 2
    table: { oct: "Oct 2, 2026", notes: false, rows: {
      "Umbreon VMAX 215/203": ["EVS21", "215", "pokemon-evolving-skies/umbreon-vmax-215"],
      "Umbreon VMAX 214/203": ["EVS21", "214", null],
      "Umbreon VMAX 095/203": ["EVS21", "95", null] } },
    title: (r) => `How Much Is Moonbreon Worth? ${m0(r.raw.m)} Raw${r.p10 ? `, ${m0(r.p10.m)} PSA 10` : ""}`, // IX-19 / Q-195: no " — Dated Sold Comps, <month>" suffix (Q-178 title)
    h1: (r) => `<em>${m0(r.raw.m)} raw</em>`,
    meta: (r) => `Moonbreon (Umbreon VMAX 215/203, Evolving Skies alt art) sold for a ${m2(r.raw.m)} median across ${r.raw.n} raw sales in the 30 days to ${day(r.raw.d)}${r.p10 ? `; PSA 10 ${m2(r.p10.m)} (${r.p10.n} dated sales)` : ""}${r.p9 ? `, PSA 9 ${m2(r.p9.m)} (${r.p9.n})` : ""}. Japanese, Korean and look-alike Umbreon VMAX cards priced from sold comps.` },
  // Q-091 (GAPS P91, KB run 45): the promo has no index; Coverage Builder marks it as tracked card trk-svp85 (raw: 90-day
  // median of clean PriceCharting sold rows, data/cards/trk.json; graded: data/cards/g-trk.json "svp85"). Its by-grade table
  // bakes the Raw, PSA 10 and PSA 9 rows; the sealed and CGC 10 rows keep their Oct 5 read.
  { page: "van-gogh-pikachu-worth.html", tk: "TRK", num: "svp85", path: null, cov: "trk-svp85",
    means: true, // Q-092 (O-136): the grading FAQ answer and the first two "What This Means" paragraphs follow the marks
    grades: { oct: "Oct 5, 2026", rows: { "Raw (ungraded)": "raw", "PSA 10": "p10", "PSA 9": "p9" },
      method: /Raw is the median of the most recent 30 ungraded sales PriceCharting lists, less three that were graded copies sold in the ungraded tab \(a PSA-titled sale on Sep 22, a PSA 9 on Sep 18 and an AOG 10 on Sep 20\)\./ },
    intro: "Van Gogh Pikachu &mdash; Pikachu with Grey Felt Hat, SVP 085, the Van Gogh Museum promo &mdash;",
    title: () => "How Much Is Van Gogh Pikachu Worth? Dated Sold Comps, Raw and Graded",
    h1: () => "<em>by grade: dated comps below</em>",
    meta: () => "Van Gogh Pikachu (Pikachu with Grey Felt Hat, SVP 085) priced from dated sold comps, raw, PSA 10, PSA 9 and CGC 10. Sold comps, not asks." },
  // Q-160 (O-177 a, KB P103, CoS Dec 7): the PB guide's lead reads the same PB26 index marks as its table (one date on the
  // page; the table and dated lines are rolled by tools/build-pb-guide-marks.mjs), not the nightly feed.
  { page: "pitch-black-set-guide.html", tk: "PB26", num: "116", path: "pokemon-pitch-black/mega-darkrai-ex-116", alt: { num: "120", path: "pokemon-pitch-black/mega-darkrai-ex-120" }, idxLead: true,
    hero: /The figures on this page were read on Sep 28, 2026: the Mega Darkrai ex SIR sold around \$184\.01 then, with the gold Mega Hyper Rare #120 below it at \$155\.03\./ },
];

const IDX = JSON.parse(read("data/indices.json"));
const FEED = JSON.parse(read("data/feed/sold-marks.json"));
const feedRaw = new Map((FEED.cards || []).filter((x) => x && x.cond === "Raw" && x.source === "sold").map((x) => [x.key, x]));
const COV = new Map();
for (const c of JSON.parse(read("data/cards/trk.json")).cards || []) COV.set(c.id, c);
function covOf(id) {
  const c = id && COV.get(id);
  if (c && c.raw > 0 && c.wn >= 3 && !c.nv) return { m: c.raw, n: c.wn, d: c.rawAsOf, src: "tracked-card sold comps", win: c.win || 90, lo: c.lo, hi: c.hi };
  return null;
}
function rawOf(tk, num, p) {
  const f = p && feedRaw.get("sold:" + p);
  if (f && f.last > 0 && f.n30 >= 3) return { m: f.last, n: f.n30, d: FEED.day, src: "nightly sold feed" };
  const b = tk && (IDX[tk]?.basket || []).find((b) => String(b.num) === String(num));
  if (b && b.price > 0 && b.n30 >= 3 && !b.ptHold && !b.heldMove) return { m: b.price, n: b.n30, d: b.asOf, src: `${tk} index mark` };
  return null;
}
function gradedOf(tk, num) {
  const f = tk && path.join(REPO, `data/cards/g-${tk.toLowerCase()}.json`);
  if (!f || !fs.existsSync(f)) return {};
  const c = (JSON.parse(fs.readFileSync(f, "utf8")).cards || {})[String(num)]; if (!c) return {};
  const cell = (x) => x && x.m > 0 && x.n >= 3 && !x.held ? { m: x.m, n: x.n, d: c.asOf, last: x.last, win: parseInt(x.basis, 10) || 30 } : null;
  return { p10: cell(c.psa10), p9: cell(c.psa9) };
}
const S = "<!-- WORTH:NOW:START — current sold marks, generated by tools/build-worth-now.mjs from data/feed/sold-marks.json + data/cards/g-*.json. Do not hand-edit. -->";
const E = "<!-- WORTH:NOW:END -->";
const blockRe = /<!-- WORTH:NOW:START[\s\S]*?<!-- WORTH:NOW:END -->/;
const attr = (s) => s.replace(/&(?!(?:[a-z]+|#\d+);)/g, "&amp;").replace(/"/g, "&quot;");

// Q-055 / O-123 (CoS option 1): the dated table on /charizard-ex-worth. Rows whose card has a marks file get their cells baked
// from the same sources as the lead (raw: feed or index mark; graded: g-<tk>.json), each inside <!-- WORTH:CELL --> sub-markers.
// A cell with no clean mark keeps its dated Oct 8 read; a cell this tool baked before that loses its mark prints "Re-read".
// The tool also owns the table stamp, the raw-method sentence, the disclaimer's source sentence and the two "highest" notes.
const CS = "<!-- WORTH:CELL:START -->", CE = "<!-- WORTH:CELL:END -->";
const md = (d) => day(d).replace(/, \d{4}$/, "");
function bakeTable(html, t) {
  let marked = 0, rawDays = [], gDays = [];
  // Q-059: scope "first" limits the bake to the first roi-table (pages with a second table of the same card names)
  let pre = "", post = "";
  if (t.scope === "first") { const a = html.indexOf('<table class="roi-table">'), b = html.indexOf("</table>", a) + 8;
    pre = html.slice(0, a); post = html.slice(b); html = html.slice(a, b); }
  html = html.replace(/<tr>\s*<td><span class="roi-name">([^<]*)<\/span>[\s\S]*?<\/tr>/g, (tr, name) => {
    const k = t.rows[name.trim()]; if (!k) return tr;
    const [tk, num, p] = k; const raw = rawOf(tk, num, p); const g = gradedOf(tk, num);
    const cells = [raw && { m: raw.m, sub: `median of ${raw.n} sales, 30 days to ${md(raw.d)}`, d: raw.d },
      g.p10 && { m: g.p10.m, sub: `median of ${g.p10.n} dated sales, ${g.p10.win} days to ${md(g.p10.d)}`, d: g.p10.d },
      g.p9 && { m: g.p9.m, sub: `median of ${g.p9.n} dated sales, ${g.p9.win} days to ${md(g.p9.d)}`, d: g.p9.d }];
    let i = -1, any = false;
    const out = tr.replace(/<td>((?:(?!<\/td>)[\s\S])*)<\/td>/g, (td, inner) => {
      i++; if (i < 1 || i > 3) return td;
      const c = cells[i - 1], was = inner.startsWith(CS);
      if (c) { any = true; (i === 1 ? rawDays : gDays).push(String(c.d).slice(0, 10));
        return `<td>${CS}<span class="roi-price">${m2(c.m)}</span><span class="roi-sub">${c.sub}</span>${CE}</td>`; }
      return was ? `<td>${CS}<span class="roi-sub nosale">Re-read</span>${CE}</td>` : td;
    });
    if (any) marked++;
    return out;
  });
  const total = (html.match(/<span class="roi-name">/g) || []).length;
  html = pre + html + post;
  const last = (a) => a.sort().slice(-1)[0];
  const rd = last(rawDays), gd = last(gDays);
  const tableStamp = marked ? `${marked} row${marked === 1 ? "" : "s"} on sold marks to ${day(rd)}${total - marked ? `, ${total - marked} row${total - marked === 1 ? "" : "s"} sold comps of ${t.oct}` : ""}` : `sold comps of ${t.oct}`;
  html = html.replace(/(<span data-prices-updated="[^"]*">&#128337; Lead answer: sold marks to [^·]*· table: )[^<]*/, (x, a) => a + tableStamp);
  html = html.replace(/(<p class="section-intro">)(?:<!-- WORTH:METHOD:START -->[\s\S]*?<!-- WORTH:METHOD:END -->|Raw is the median of sales in the last 30 days, taken from the most recent 30 that PriceCharting lists\.)/,
    (x, a) => a + `<!-- WORTH:METHOD:START -->Raw is the median of sales in the last 30 days as PriceCharting lists them; the rows dated ${t.oct.replace(/, \d{4}$/, "")} used the most recent 30.<!-- WORTH:METHOD:END -->`);
  const names = Object.keys(t.rows).map((n) => n.replace(/^.* /, "")).join(", ");
  html = html.replace(new RegExp(String.raw`(<p class="disclaimer">)(?:<!-- WORTH:SRC:START -->[\s\S]*?<!-- WORTH:SRC:END -->|Every figure (?:on this page|in this table) is one of our sold comps &mdash; a completed eBay sale as listed by PriceCharting, read ${t.oct} &mdash; shown with its count and its (?:dates|window)\.)`),
    (x, a) => a + `<!-- WORTH:SRC:START -->Every figure ${t.scope === "first" ? "in this table" : "on this page"} is a median of completed eBay sales as listed by PriceCharting, shown with its count and its dates.${marked ? ` The rows for ${names} come from our sold marks (raw to ${day(rd)}${gd ? `, graded to ${day(gd)}` : ""}); the other rows were read ${t.oct}.` : ` Read ${t.oct}.`}<!-- WORTH:SRC:END -->`);
  // the two "highest on this page" notes follow the printed cells
  if (t.notes === false) return html;
  const NOTES = [" &middot; the highest raw price on this page", " &middot; the highest PSA 10 price on this page"];
  for (const n of NOTES) html = html.split(n).join("");
  const rows = [...html.matchAll(/<tr>\s*<td><span class="roi-name">([^<]*)<\/span>[\s\S]*?<\/tr>/g)].map((m) => {
    const tds = [...m[0].matchAll(/<td>((?:(?!<\/td>)[\s\S])*)<\/td>/g)].map((x) => x[1]);
    const v = (s) => { const q = /<span class="roi-price">\$([\d,.]+)<\/span>/.exec(s || ""); return q ? +q[1].replace(/,/g, "") : -1; };
    return { name: m[1], raw: v(tds[1]), p10: v(tds[2]) };
  });
  const top = (key) => rows.reduce((a, b) => (b[key] > a[key] ? b : a));
  for (const [key, n] of [["raw", NOTES[0]], ["p10", NOTES[1]]]) {
    const r = top(key); const re = new RegExp(`(<span class="roi-name">${r.name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}<\/span><span class="roi-sub">)((?:(?!<\\/span>)[^])*)`);
    html = html.replace(re, (x, a, b) => a + b + n);
  }
  return html;
}

// Q-091: a by-grade table (one row per grade: Grade | Sold median | Range | Buy). Rows named in g.rows bake their median and
// range cells inside WORTH:CELL sub-markers from the lead's marks; a row whose mark is gone prints "Re-read"; other rows keep
// their dated read. The tool also owns the table stamp, the raw-method sentence and the disclaimer's source sentence.
function bakeGrades(html, g, r) {
  const a = html.indexOf('<table class="roi-table">'), b = html.indexOf("</table>", a) + 8; if (a < 0) return html;
  let t = html.slice(a, b), marked = 0, total = 0;
  t = t.replace(/<tr>\s*<td><span class="roi-name">([^<]*)<\/span>[\s\S]*?<\/tr>/g, (tr, name) => {
    total++; const k = g.rows[name.trim()]; if (!k) return tr;
    const m = r[k]; let i = -1; if (m) marked++;
    const sub = m && (k === "raw" ? `median of ${m.n} sales, ${m.win || 30} days to ${md(m.d)}` : `median of ${m.n} dated sales, ${m.win || 30} days to ${md(m.d)}`);
    const rng = m && (k === "raw" ? (m.lo > 0 && m.hi > 0 ? `<span class="roi-price">${m2(m.lo)}–${m2(m.hi)}</span><span class="roi-sub">low and high of those ${m.n} sales</span>` : null)
      : (m.last && m.last.p > 0 ? `<span class="roi-price">${m2(m.last.p)}</span><span class="roi-sub">last sale, ${md(m.last.d)}</span>` : null));
    return tr.replace(/<td>((?:(?!<\/td>)[\s\S])*)<\/td>/g, (td, inner) => {
      i++; if (i < 1 || i > 2) return td; const was = inner.startsWith(CS);
      const v = !m ? null : i === 1 ? `<span class="roi-price">${m2(m.m)}</span><span class="roi-sub">${sub}</span>` : rng || `<span class="roi-sub">${sub}</span>`;
      if (v) return `<td>${CS}${v}${CE}</td>`;
      return was ? `<td>${CS}<span class="roi-sub nosale">Re-read</span>${CE}</td>` : td;
    });
  });
  html = html.slice(0, a) + t + html.slice(b);
  const ds = ["raw", "p10", "p9"].map((k) => r[k] && String(r[k].d).slice(0, 10)).filter(Boolean).sort();
  const rd = ds.slice(-1)[0];
  const stamp = marked ? `${marked} row${marked === 1 ? "" : "s"} on sold marks to ${day(rd)}${total - marked ? `, ${total - marked} row${total - marked === 1 ? "" : "s"} sold comps of ${g.oct}` : ""}` : `sold comps of ${g.oct}`;
  html = html.replace(/(<span data-prices-updated="[^"]*">&#128337; Lead answer: sold marks to [^·]*· table: )[^<]*/, (x, p) => p + stamp);
  const meth = r.raw ? `Raw is the median of clean ungraded sales PriceCharting lists in the last ${r.raw.win || 30} days (graded copies sold in the ungraded tab are left out); the sealed row is the ${g.oct.replace(/, \d{4}$/, "")} read.` : "";
  if (/<!-- WORTH:METHOD:START -->/.test(html)) html = html.replace(/<!-- WORTH:METHOD:START -->[\s\S]*?<!-- WORTH:METHOD:END -->/, () => `<!-- WORTH:METHOD:START -->${meth}<!-- WORTH:METHOD:END -->`);
  else if (meth && g.method.test(html)) html = html.replace(g.method, () => `<!-- WORTH:METHOD:START -->${meth}<!-- WORTH:METHOD:END -->`);
  const names = Object.keys(g.rows).filter((n) => r[g.rows[n]]).join(", ");
  html = html.replace(new RegExp(String.raw`(<p class="disclaimer">)(?:<!-- WORTH:SRC:START -->[\s\S]*?<!-- WORTH:SRC:END -->|Every figure in this table is one of our sold comps &mdash; a completed eBay sale as listed by PriceCharting, read ${g.oct} &mdash; shown with its count and its window\.)`),
    (x, p) => p + `<!-- WORTH:SRC:START -->Every figure in this table comes from completed eBay sales as listed by PriceCharting: a median with its count and its dates, or one dated last sale.${marked ? ` The ${names} rows come from our sold marks (to ${day(rd)}); the other rows were read ${g.oct}.` : ` Read ${g.oct}.`}<!-- WORTH:SRC:END -->`);
  return html;
}

// Q-092 (LEDGER O-136, KB P91 residual): on /van-gogh-pikachu-worth the grading FAQ answer (JSON-LD, plain text) and the first
// two "What This Means" paragraphs printed the Oct 5 read beside a table baked from the Nov marks. They are now baked from the
// same marks as the lead (raw: tracked-card window with n; graded: g-trk 30 days with n), between WORTH:MEANS sub-markers; the
// CGC 10 figure is not marked, so its sentence is carried from the page and labelled as the Oct 5 read. Ratios are computed,
// never typed. The sealed sentence is labelled with its read date and the "about four weeks" line names the windows used.
const MS_S = "<!-- WORTH:MEANS:START — generated by tools/build-worth-now.mjs from the marks. Do not hand-edit. -->", MS_E = "<!-- WORTH:MEANS:END -->";
function bakeMeans(html, g, r) {
  const pct = (a, b) => Math.abs((a - b) / b * 100).toFixed(1);
  const x = (a, b) => (a / b).toFixed(1);
  const cgcM = /[Aa] CGC 10 sold for (\$[\d,.]+) \(([^)]*)\)/.exec(html);
  const cgc = cgcM ? ` A CGC 10 sold for ${cgcM[1]} (${cgcM[2]}) in the ${g.oct.replace(/, \d{4}$/, "")} read.` : "";
  const { raw, p9, p10 } = r;
  const rawTxt = raw && `the ${m2(raw.m)} raw median (${raw.n} sales, ${raw.win || 30} days to ${md(raw.d)})`;
  let p1, p2;
  if (raw && p9) {
    const d = (p9.m - raw.m) / raw.m, head = Math.abs(d) < 0.1 ? "A PSA 9 sells close to raw." : d > 0 ? "A PSA 9 sells above raw." : "A PSA 9 sells below raw.";
    p1 = `<p><strong>${head}</strong> The PSA 9 median, ${m2(p9.m)} (${p9.n} dated sales, ${p9.win} days to ${md(p9.d)}), sits ${pct(p9.m, raw.m)}% ${d >= 0 ? "above" : "under"} ${rawTxt}.</p>`;
  } else p1 = `<p><strong>PSA 9 against raw.</strong> One of the two marks is being re-read; the table above holds the dated cells.</p>`;
  if (raw && p10) {
    p2 = `<p><strong>A PSA 10 sells at ${x(p10.m, raw.m)} times raw.</strong> A PSA 10 at ${m2(p10.m)} (${p10.n} dated sales, ${p10.win} days to ${md(p10.d)}) is ${x(p10.m, raw.m)} times the raw median${p9 ? `, and the gap between a PSA 10 and a PSA 9 is ${m2(p10.m - p9.m)}` : ""}.${cgc}</p>`;
  } else p2 = `<p><strong>The PSA 10.</strong> Its mark is being re-read; the table above holds the dated cells.${cgc}</p>`;
  const block = `${MS_S}\n    ${p1}\n    ${p2}\n    ${MS_E}`;
  const re = /<!-- WORTH:MEANS:START[\s\S]*?<!-- WORTH:MEANS:END -->|<p><strong>A PSA 9 is worth about the same as raw\.<\/strong>[\s\S]*?<\/p>\s*<p><strong>The grading bet is the 10\.<\/strong>[\s\S]*?<\/p>/;
  if (!re.test(html)) throw new Error("van-gogh: What This Means paragraphs not found");
  html = html.replace(re, () => block);
  // FAQ JSON-LD, second answer (plain text, no link)
  if (raw && (p10 || p9)) {
    const parts = [p10 && `A PSA 10 sold for a ${m2(p10.m)} median (${p10.n} dated sales in the ${p10.win} days to ${day(p10.d)}), ${x(p10.m, raw.m)} times the ${m2(raw.m)} raw median (${raw.n} sales in the ${raw.win || 30} days to ${day(raw.d)})`,
      p9 && `${p10 ? "a" : "A"} PSA 9 for ${m2(p9.m)} (${p9.n} dated sales), ${pct(p9.m, raw.m)}% ${p9.m >= raw.m ? "above" : "under"} raw`].filter(Boolean);
    const ans = parts.join("; ") + ".";
    html = html.replace(/("name":"Is Van Gogh Pikachu worth grading\?","acceptedAnswer":\{"@type":"Answer","text":")((?:[^"\\]|\\.)*)(")/, (m, a, t, b) => a + JSON.stringify(ans).slice(1, -1) + b);
  }
  html = html.replace(/(<strong>Sealed adds little on the tape\.<\/strong>) The 14 raw sales titled sealed/, (m, a) => `${a} In the ${g.oct.replace(/, \d{4}$/, "")} read, the 14 raw sales titled sealed`);
  const win = raw && `<!-- WORTH:WIN:START -->This page reads ${raw.win || 30} days of raw sales${p10 || p9 ? ` and ${(p10 || p9).win} days of graded sales` : ""}<!-- WORTH:WIN:END -->`;
  if (win) html = html.replace(/<!-- WORTH:WIN:START -->[\s\S]*?<!-- WORTH:WIN:END -->|This page reads about four weeks of sales/, () => win);
  return html;
}

let changed = 0;
for (const c of CONFIG) {
  const file = path.join(REPO, c.page); let html = fs.readFileSync(file, "utf8"); const before = html;
  const r = { raw: rawOf(c.tk, c.num, c.path) || covOf(c.cov), ...gradedOf(c.tk, c.num) };
  let inner;
  if (c.hero && c.idxLead) {
    const ib = (n) => (IDX[c.tk]?.basket || []).find((b) => String(b.num) === String(n) && b.price > 0 && !b.ptHold && !b.heldMove);
    const s1 = ib(c.num), s2 = ib(c.alt.num);
    inner = s1 ? `On the ${c.tk} index's ${day(s1.asOf)} sold marks (PriceCharting ungraded sold comps), the Mega Darkrai ex SIR is ${m2(s1.price)}${s2 && s2.asOf === s1.asOf ? `, with the gold Mega Hyper Rare #120 at ${m2(s2.price)}` : ""}.` : "The dated sold marks for every chase card are in the table below.";
    r.raw = s1 ? { m: s1.price, d: s1.asOf, src: `${c.tk} index mark` } : null;
  } else if (c.hero) {
    const a = rawOf(c.tk, c.alt.num, c.alt.path);
    inner = r.raw ? `On the ${day(r.raw.d)} sold marks, the Mega Darkrai ex SIR sells for a ${m2(r.raw.m)} raw median (${r.raw.n} sales, 30 days)${a ? `, with the gold Mega Hyper Rare #120 at ${m2(a.m)} (${a.n} sales)` : ""}.` : "The dated sold marks for every chase card are in the table below.";
  } else if (r.raw) {
    const g = r.p10 ? ` A PSA 10 sold for a <b>${m2(r.p10.m)}</b> median (${r.p10.n} dated sales in the ${r.p10.win} days to ${day(r.p10.d)})${r.p9 ? `; a PSA 9 for <b>${m2(r.p9.m)}</b> (${r.p9.n} dated sales)` : ""}.` : "";
    inner = `<p class="q-answer">${c.intro} sold for a <b>${m2(r.raw.m)}</b> median across ${r.raw.n} raw sales in the ${r.raw.win || 30} days to ${day(r.raw.d)} (${r.raw.src}).${g}</p>`;
  } else {
    inner = `<p class="q-answer">${c.intro} is not in an index we mark yet, so this page prints no current figure. The table below holds its dated sold comps, raw and graded, with the dates they were read.</p>`;
  }
  const block = S + inner + E;
  if (blockRe.test(html)) html = html.replace(blockRe, () => block);
  else if (c.hero) { if (!c.hero.test(html)) throw new Error(c.page + ": hero sentence not found"); html = html.replace(c.hero, () => block); }
  else { const re = /<p class="q-answer">[\s\S]*?<\/p>/; if (!re.test(html)) throw new Error(c.page + ": p.q-answer not found"); html = html.replace(re, () => block); }
  for (const d of c.drop || []) html = html.replace(d, (m, a) => a ? ` Today's mark is also on ${a}.` : "");
  if (c.title) { const t = c.title(r); html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${t} | ShopCardHub</title>`).replace(/(<meta property="og:title" content=")[^"]*(")/, (x, a, b) => a + attr(t) + b).replace(/(<meta name="twitter:title" content=")[^"]*(")/, (x, a, b) => a + attr(t) + b); }
  if (c.meta) { const m = attr(c.meta(r)); html = html.replace(/(<meta name="description" content=")[^"]*(")/, (x, a, b) => a + m + b); }
  if (c.h1) html = html.replace(/(<h1>[^<]* is worth )(?:<em>[^<]*<\/em>)/, (x, a) => a + c.h1(r));
  if (!c.hero) {
    // the FAQ JSON-LD's first answer says what the lead says (plain text: no link, no eBay URL); the hero stamp dates both reads
    const plain = inner.replace(/<[^>]+>/g, "").replace(/&mdash;/g, "—").replace(/\s+/g, " ").trim();
    html = html.replace(/("acceptedAnswer":\{"@type":"Answer","text":")((?:[^"\\]|\\.)*)(")/, (x, a, t, b) => a + JSON.stringify(plain).slice(1, -1) + b);
    if (r.raw) html = html.replace(/<span data-prices-updated="[^"]*">(&#128337; )(?:Lead answer: sold marks to [^·]*· table: )?([^<]*)/, (x, ic, orig) =>
      `<span data-prices-updated="${String(r.raw.d).slice(0, 10)}">${ic}Lead answer: sold marks to ${day(r.raw.d)} · table: ${orig.charAt(0).toLowerCase() + orig.slice(1)}`);
  }
  if (c.table) html = bakeTable(html, c.table);
  if (c.grades) html = bakeGrades(html, c.grades, r);
  if (c.means) html = bakeMeans(html, c.grades, r);
  if (html !== before) { changed++; if (!CHECK) fs.writeFileSync(file, html); }
  console.log(`${c.page}: ${r.raw ? `raw ${m2(r.raw.m)} n${r.raw.n} ${r.raw.d}` : "no raw mark (fallback)"}${r.p10 ? ` · PSA 10 ${m2(r.p10.m)} n${r.p10.n}` : ""}${r.p9 ? ` · PSA 9 ${m2(r.p9.m)} n${r.p9.n}` : ""}${html !== before ? " · written" : " · unchanged"}`);
}
if (CHECK && changed) { console.error(`worth-now: ${changed} page(s) out of date`); process.exit(1); }
