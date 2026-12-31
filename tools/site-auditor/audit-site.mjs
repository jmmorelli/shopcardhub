#!/usr/bin/env node
// audit-site.mjs — deterministic technical sweep for the MWF Site Auditor agent.
// Read-only: scans the repo, prints findings, exits 1 on any FAIL.
// Ground-truth layer: everything here is a hard check, not a judgment call.
// The agent run wraps this + audit-prices.mjs, adds the judgment-call passes
// (see tools/site-auditor/CHARTER.md), and files proposals — never edits.
//
// Usage: node tools/site-auditor/audit-site.mjs [--json]

import fs from "node:fs";
import { compactNav, isTemplateCardPage } from "../lib/nav-compact.mjs";   // Q-098
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { sitemapText, CARDS_IN_SEARCH, isTemplateCardLoc } from "../lib/sitemap-files.mjs"; // IX-1: the sitemap is sitemap.xml + sitemap-cards.xml

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const JSON_OUT = process.argv.includes("--json");

// Pages that intentionally sit outside the public site contract
const SKIP_FILES = new Set(["card-dungeon.html", "welcome-email.html"]);
// Pages allowed to be missing from sitemap.xml (utility/legal are IN the sitemap
// on this site; only truly private pages belong here)
// index = served at /; set-index-preview = the BOW26 mockup (title starts "MOCKUP —"),
// deliberately unlisted and noindexed rather than added to the sitemap (Aug 25, 2026).
const SITEMAP_EXEMPT = new Set(["card-dungeon", "welcome-email", "index", "set-index-preview",
  // Sep 8 2026 (Business Read): noindex'd utility/app pages and the host-less /card-* chart pages are
  // deliberately OUT of the sitemap — Google crawled the templated card pages and declined them.
  "cards", "watchlist", "research", "privacy", "affiliate-disclosure",
  // Oct 9 2026 (B64, Google index fixes): the live auction list is a utility — noindexed, out of the sitemap.
  "auctions",
  // Oct 23 2026: the deals screen is the same shape — a live listing list, noindexed, out of the sitemap.
  "deals",
  // Nov 18 2026 (BET-20261117-1): /search?q= is the SearchAction target — a results page per query, out of the sitemap by spec.
  "search"]);
const SITEMAP_EXEMPT_RE = /^card-/;

// THE mandatory EPN param set (see memory: Jul 28 2026 mkevt=1 incident —
// every param below missing = untracked clicks = lost income)
const EPN_REQUIRED = ["mkevt=1", "mkcid=1", "mkrid=711-53200-19255-0", "siteid=0", "campid=5339155990", "toolid=10001", "customid="];
const AMAZON_TAG = "tag=shopcardhub-20";
const AMAZON_DISCLOSURE = /as an amazon associate/i;

const findings = []; // {level: FAIL|WARN, check, file, detail}
const add = (level, check, file, detail) => findings.push({ level, check, file, detail });

const rootFiles = fs.readdirSync(REPO).filter(f => f.endsWith(".html"));
const pages = rootFiles.filter(f => !SKIP_FILES.has(f));
const read = f => fs.readFileSync(path.join(REPO, f), "utf8");
// Markup-only view: JS builds links at runtime (watchlist engine, ROI calc) —
// those carry params dynamically and are covered by their own runtime checks.
const markup = f => read(f).replace(/<script[\s\S]*?<\/script>/g, "");
// Structural view for tag counting: no <script>, no <style>, no HTML comments.
// A "<section>" inside a CSS comment (index.html, Sep 1 2026) counted as an open tag
// and produced a false 6-vs-5 imbalance — tags only exist in markup, so count only markup.
const structural = f => read(f)
  .replace(/<script[\s\S]*?<\/script>/g, "")
  .replace(/<style[\s\S]*?<\/style>/g, "")
  .replace(/<!--[\s\S]*?-->/g, "");
// Self-hosted assets (fonts/CSS moved on-site Sep 1 2026) live under these roots
const ASSET_PREFIXES = ["/api/", "/js/", "/css/", "/fonts/", "/data/"];

/* ---------- 1. EPN link compliance ---------- */
for (const f of pages) {
  const html = markup(f);
  // A ")" is legal inside an eBay search URL — the watchlist's OR syntax `justin (gonzalez,gonzales)` puts one in
  // `_nkw` — so it must not end the match (Sep 21 2026: the class excluded it, the URL was cut before campid/mkevt/
  // customid, and the gate filed three false FAILs that held card-justin-gonzalez.html on a near-empty query).
  const links = html.match(/https?:\/\/(?:www\.)?ebay\.com\/[^"' <>]+/g) || [];
  for (const u of links) {
    if (!u.includes("/sch/") && !u.includes("/itm/")) continue; // only search/item links carry EPN params
    const missing = EPN_REQUIRED.filter(p => !u.includes(p));
    if (missing.length) add("FAIL", "epn-params", f, `eBay link missing ${missing.join(",")}: ${u.slice(0, 110)}`);
    const cm = u.match(/campid=(\d+)/);
    if (cm && cm[1] !== "5339155990") add("FAIL", "epn-campid", f, `wrong campid ${cm[1]}: ${u.slice(0, 110)}`);
  }
}

/* ---------- 1b. EPN fragment defect (Sep 22 2026) ----------
   A raw "#" anywhere in an eBay URL is a fragment delimiter: the browser sends everything
   BEFORE it and drops the rest, so `_nkw=pokemon+Umbreon+ex+#161&LH_BIN=1&...&campid=...`
   reaches eBay as `_nkw=pokemon+Umbreon+ex+` with no mkevt, no campid, no customid — an
   uncredited click on a broader query. 254 such links sat on the six Pokemon index pages
   from launch until today. Check 1 could never see them: they live in `var CARDS = [...]`
   inside a <script>, and markup() strips script blocks. So this check reads the RAW file.
   Card numbers belong in _nkw as %23. */
for (const f of pages) {
  const raw = read(f);
  const links = raw.match(/https?:\/\/(?:www\.)?ebay\.com\/[^"'\\ <>]+/g) || [];
  for (const u of links) {
    if (!u.includes("/sch/") && !u.includes("/itm/")) continue;
    if (u.includes("#")) add("FAIL", "epn-fragment", f, `raw "#" truncates the URL — eBay receives only "${u.split("#")[0].slice(-60)}" and no tracking params: ${u.slice(0, 120)}`);
  }
}

/* ---------- 1c. Dead hand-built href (Sep 28 2026, audit-2026-09-28-3) ----------
   remark-indices.mjs built the ticker strip from a hardcoded page map that never got PF25, so
   every index page shipped href="undefined" and all three gates passed it. Any rendered
   href/src that is undefined, null, NaN or empty is a FAIL. Reads markup() (scripts stripped):
   a template literal inside a <script> is not a rendered link. */
for (const f of pages) {
  const html = markup(f);
  const bad = html.match(/\s(?:href|src)\s*=\s*(["'])\s*(?:#?\/?(?:undefined|null|NaN))?\s*\1/g) || [];
  for (const b of bad) add("FAIL", "dead-href", f, `rendered link with no target: ${b.trim().slice(0, 60)}`);
}

/* ---------- 2. Amazon link compliance ---------- */
for (const f of pages) {
  const html = markup(f);
  const links = html.match(/https?:\/\/(?:www\.)?amazon\.com\/[^"' )<>]+/g) || [];
  if (!links.length) continue;
  for (const u of links) if (!u.includes(AMAZON_TAG)) add("FAIL", "amazon-tag", f, `untagged Amazon link: ${u.slice(0, 110)}`);
  if (!AMAZON_DISCLOSURE.test(read(f))) add("FAIL", "amazon-disclosure", f, "page has Amazon links but no Associates disclosure wording");
}

/* ---------- 3. Internal links resolve ---------- */
const slugSet = new Set(rootFiles.map(f => "/" + f.replace(/\.html$/, "")));
slugSet.add("/"); // homepage
for (const f of pages) {
  const html = markup(f);
  const hrefs = [...html.matchAll(/href="(\/[^"#?]*)/g)].map(m => m[1]).filter(h => !/[\s')]/.test(h));
  for (let h of hrefs) {
    if (ASSET_PREFIXES.some(p => h.startsWith(p)) || h === "/favicon.svg" || h === "/sitemap.xml") {
      const p = path.join(REPO, h);
      if (!fs.existsSync(p)) add("FAIL", "asset-missing", f, `asset href ${h} not on disk`);
      continue;
    }
    h = h.replace(/\/$/, "") || "/";
    if (h !== "/" && !slugSet.has(h) && !slugSet.has(h.replace(/\.html$/, "")))
      add("FAIL", "dead-internal-link", f, `href ${h} has no matching page file`);
  }
}

/* ---------- 4. Local images exist; remote hosts inventoried ---------- */
const remoteHosts = new Map();
for (const f of pages) {
  const html = markup(f);
  for (const m of html.matchAll(/(?:src|srcset)="([^"]+)"/g)) {
    const src = m[1].split(" ")[0].split("?")[0]; // strip cache-buster query strings
    if (src.startsWith("/")) {
      if (!fs.existsSync(path.join(REPO, src))) add("FAIL", "local-asset-missing", f, src);
    } else if (/^https?:\/\//.test(src)) {
      try { const h = new URL(src).host; remoteHosts.set(h, (remoteHosts.get(h) || 0) + 1); } catch {}
    }
  }
}

/* ---------- 5. HTML integrity (tag balance) ---------- */
for (const f of pages) {
  const html = structural(f); // markup only — style/script/comments stripped (Sep 2 2026)
  for (const tag of ["div", "section", "table", "a"]) {
    const open = (html.match(new RegExp(`<${tag}[\\s>]`, "g")) || []).length;
    const close = (html.match(new RegExp(`</${tag}>`, "g")) || []).length;
    if (open !== close) add("FAIL", "tag-balance", f, `<${tag}> ${open} open vs ${close} close`);
  }
}

/* ---------- 6. Nav single-source (all pages share one NAV block) ---------- */
// Q-098 (Build Loop, Dec 1 2026; CoS LEDGER O-140): the template's static card pages carry the compact menu
// (tools/lib/nav-compact.mjs). Each group must agree within itself, and the card group must be exactly compactNav() of the
// site's block, so the two can never drift apart.
const navBlocks = new Map(), cardNavBlocks = new Map(), rawNav = new Map();
for (const f of pages) {
  const html = read(f);
  const m = html.match(/<!-- NAV:START -->([\s\S]*?)<!-- NAV:END -->/);
  if (!m) { add("WARN", "nav-missing", f, "no NAV:START/END block"); continue; }
  const key = m[1].replace(/\s+/g, " ").trim();
  const grp = isTemplateCardPage(html) ? cardNavBlocks : navBlocks;
  grp.set(key, (grp.get(key) || []).concat(f));
  if (!rawNav.has(key)) rawNav.set(key, m[0]);
}
const navMajority = (grp, what) => {
  if (!grp.size) return null;
  const sorted = [...grp.entries()].sort((a, b) => b[1].length - a[1].length);
  for (const [, files] of sorted.slice(1))
    add("FAIL", "nav-drift", files.join(","), `${what} nav block differs from the majority variant (${sorted[0][1].length} pages) — rerun tools/build-nav.js`);
  return sorted[0][0];
};
const siteNav = navMajority(navBlocks, "site"), cardNav = navMajority(cardNavBlocks, "card-page");
if (siteNav && cardNav) {
  let want = null;
  try { want = compactNav(rawNav.get(siteNav)).match(/<!-- NAV:START -->([\s\S]*?)<!-- NAV:END -->/)[1].replace(/\s+/g, " ").trim(); } catch (e) { add("FAIL", "nav-drift", "tools/lib/nav-compact.mjs", `compactNav failed on the site block: ${e.message}`); }
  if (want != null && want !== cardNav) add("FAIL", "nav-drift", cardNavBlocks.get(cardNav).slice(0, 5).join(",") + " …", "card-page nav block is not compactNav() of the site block — rerun tools/build-nav.js");
}
try {
  const nav = JSON.parse(read("data/nav.json"));
  for (const e of nav.searchExtra || [])
    if (!slugSet.has(e.href.split("#")[0])) add("FAIL", "nav-search-dead", "data/nav.json", `searchExtra ${e.href} has no page`);
} catch (e) { add("FAIL", "nav-json", "data/nav.json", "unparseable: " + e.message); }

/* ---------- 7. Sitemap coverage (both directions) ---------- */
try {
  const xml = sitemapText(REPO); // IX-1: both sitemap files
  const inMap = new Set([...xml.matchAll(/shopcardhub\.com\/([a-z0-9-]*)/g)].map(m => m[1]).filter(Boolean));
  for (const f of pages) {
    const slug = f.replace(/\.html$/, "");
    // Oct 21 2026 (P0-D, desk ruling Oct 20): a page carrying robots noindex in its <head> is deliberately
    // out of the sitemap — keyed on the meta itself, never a blanket slug list.
    const noindexed = /<meta\s+name="robots"\s+content="[^"]*noindex/i.test(read(f).split(/<body[\s>]/i)[0]);
    if (!inMap.has(slug) && !noindexed && !SITEMAP_EXEMPT.has(slug) && !SITEMAP_EXEMPT_RE.test(slug)) add("WARN", "sitemap-missing-page", f, `page not in sitemap.xml`);
  }
  for (const slug of inMap)
    if (!fs.existsSync(path.join(REPO, slug + ".html"))) add("FAIL", "sitemap-dead-url", "sitemap.xml", `/${slug} listed but no file`);
  // B64 (Oct 9 2026, Google index fixes — GSC: 102 known, 3 indexed): the sitemap lists only pages we want ranked.
  // Every <loc> must be a real page that is self-canonical and not noindexed; no noindexed page may be in the sitemap;
  // every <url> carries a dated <lastmod> (tools/sitemap-lastmod.mjs writes them from git history on each nightly).
  const NOINDEX_RE = /<meta\s+name="robots"\s+content="[^"]*noindex/i;
  const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1]);
  for (const loc of locs) {
    const u = new URL(loc);
    if (u.host !== "www.shopcardhub.com" || u.protocol !== "https:") add("FAIL", "sitemap-host", "sitemap.xml", `${loc} is not on https://www.shopcardhub.com`);
    const slug = u.pathname.replace(/^\//, "").replace(/\/$/, "");
    const file = (slug || "index") + ".html";
    if (!fs.existsSync(path.join(REPO, file))) continue; // sitemap-dead-url above
    const head = read(file).split(/<body[\s>]/i)[0];
    if (NOINDEX_RE.test(head)) add("FAIL", "sitemap-noindex", "sitemap.xml", `/${slug} is in the sitemap but carries noindex`);
    const canon = (head.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i) || [])[1];
    const want = `https://www.shopcardhub.com/${slug}`;
    if (!canon) add("WARN", "sitemap-canonical", file, `in the sitemap with no canonical (expected ${want})`);
    else if (canon.replace(/\/$/, "") !== want.replace(/\/$/, "")) add("FAIL", "sitemap-canonical", file, `canonical ${canon} ≠ sitemap URL ${want}`);
  }
  for (const u of xml.matchAll(/<url>[\s\S]*?<\/url>/g)) {
    const loc = (u[0].match(/<loc>\s*([^<\s]+)/) || [])[1] || "?";
    if (!/<lastmod>\s*\d{4}-\d{2}-\d{2}/.test(u[0])) add("WARN", "sitemap-lastmod", "sitemap.xml", `${loc} has no dated <lastmod> — run tools/sitemap-lastmod.mjs`);
  }
  // Dec 30 2026 (hobby-first ruling, cut list E; tools/lib/sitemap-files.mjs CARDS_IN_SEARCH): while the card pages are out
  // of search, no /card- URL may sit in a sitemap file and every generated card page (the template's <main class="cdp">
  // pages) must carry noindex. Hand-built card pages are not this rule's.
  if (!CARDS_IN_SEARCH) {
    for (const loc of locs) if (isTemplateCardLoc(REPO, loc)) add("FAIL", "card-in-sitemap", "sitemap-cards.xml", `${loc} is listed but card pages are out of search`);
    for (const f of fs.readdirSync(REPO).filter((x) => /^card-.*\.html$/.test(x))) {
      const t = read(f);
      if (/<main class="cdp" id="cdp" aria-live="polite" data-card-id=/.test(t) && !NOINDEX_RE.test(t.split(/<body[\s>]/i)[0])) add("FAIL", "card-indexable", f, `generated card page without noindex while card pages are out of search`);
    }
  }
  for (const f of pages) {
    const slug = f.replace(/\.html$/, "");
    if (inMap.has(slug) && NOINDEX_RE.test(read(f).split(/<body[\s>]/i)[0])) add("FAIL", "noindex-in-sitemap", f, `noindexed page listed in sitemap.xml`);
  }
} catch (e) { add("FAIL", "sitemap", "sitemap.xml", e.message); }

/* ---------- 7b. Whole-set cost line = indices.json (R13, Oct 9 2026) ---------- */
// The plain read's "One of each of the N cards … about $X" line is baked by tools/build-sector-index.mjs from
// data/indices.json (js/plain-read.js finishCost). A page whose baked sum, count or date differs from the data has
// drifted from its own card rows — re-bake (node tools/build-sector-index.mjs --ticker <TK> --bake). Pricing integrity: FAIL.
try {
  const idx = JSON.parse(read("data/indices.json"));
  for (const f of pages) {
    const html = read(f);
    for (const m of html.matchAll(/<div class="pr" data-plain="([A-Z0-9]+)"[\s\S]*?<p class="pr-fc" data-fc="([\d.]+)" data-fc-n="(\d+)" data-fc-asof="([\d-]+)"/g)) {
      const [, tk, fc, n, asOf] = m;
      const r = idx[tk];
      if (!r || !Array.isArray(r.basket)) { add("FAIL", "finish-cost-ticker", f, `${tk} whole-set line but no basket in indices.json`); continue; }
      const cards = r.basket.filter(c => typeof c.price === "number" && c.price > 0);
      const sum = cards.reduce((a, c) => a + c.price, 0);
      const last = cards.map(c => String(c.asOf || "").slice(0, 10)).sort().pop();
      if (Math.abs(sum - +fc) > 0.011 || +n !== cards.length || last !== asOf)
        add("FAIL", "finish-cost-drift", f, `${tk} whole-set line says $${fc} / ${n} cards / ${asOf}; indices.json gives $${sum.toFixed(2)} / ${cards.length} / ${last} — re-bake`);
    }
  }
} catch (e) { add("FAIL", "finish-cost", "data/indices.json", e.message); }

/* ---------- 8. Vault track-button contract ---------- */
for (const f of pages) {
  const html = read(f);
  const hasButtons = html.includes("sch-track-card");
  const hasScript = /\/js\/vault-track\.js\?v=\d+/.test(html);
  if (hasButtons && !hasScript) add("FAIL", "vault-script-missing", f, "has ★ Track buttons but no cache-busted /js/vault-track.js include");
  if (hasButtons) {
    // feed-linked buttons must NOT carry static price seeds (engine is the truth)
    for (const m of html.matchAll(/<button[^>]*sch-track-card[^>]*>/g)) {
      const b = m[0];
      if (b.includes("data-feed") && b.includes("data-price")) add("FAIL", "vault-seed-on-feed", f, "track button has BOTH data-feed and data-price (feed-linked buttons never get static seeds)");
    }
  }
}

/* ---------- 9. data/*.json validity + calls.json invariants ---------- */
for (const jf of ["data/calls.json", "data/pipeline.json", "data/nav.json", "data/watchlist.json", "data/newsletter.json"]) {
  try { JSON.parse(read(jf)); } catch (e) { add("FAIL", "json-invalid", jf, e.message); }
}
try {
  const calls = JSON.parse(read("data/calls.json")).calls || [];
  for (const c of calls) {
    if (!["open", "trending", "final"].includes(c.state)) add("FAIL", "calls-state", "data/calls.json", `${c.id}: bad state ${c.state}`);
    if (c.type === "range") {
      if (!(c.projLow > 0 && c.projHigh >= c.projLow)) add("FAIL", "calls-range", "data/calls.json", `${c.id}: bad projection ${c.projLow}-${c.projHigh}`);
      if (c.state === "final" && !["hit", "miss_high", "miss_low"].includes(c.grade)) add("FAIL", "calls-final-grade", "data/calls.json", `${c.id}: final range call without terminal grade`);
    }
    /* FINALS MUST BE GRADED ON SOLDS — but check the READ, not the ENTRY.
       `basis` describes how the ENTRY price was sourced when the call was
       published. What matters at finalization is how the FINAL READ was sourced.
       The old rule read `basis` and so warned forever on six calls whose reads
       are PriceCharting solds — 6 warnings x 3 runs a week that no action could
       ever clear. A warning that can't be cleared teaches you to ignore the
       warnings, and the next real one goes with it. Fixed Aug 20 2026.
       Precedence: explicit readBasis > sold-source named in readLabel > basis. */
    if (c.state === "final") {
      const label = String(c.readLabel || "");
      const readIsSold =
        c.readBasis === "sold" ||
        /\b(sold|solds|sales)\b/i.test(label) ||
        /pricecharting|sportscardspro|\bscp\b/i.test(label);
      if (!readIsSold && c.basis !== "sold") {
        add("WARN", "calls-final-basis", "data/calls.json",
            `${c.id}: finalized without a sold-basis read (basis=${c.basis}, readLabel=${label ? `"${label.slice(0, 60)}"` : "none"})`);
      }
    }
  }
} catch {}

/* ---------- 10. set checklists: 1st Bowman + Bangers integrity (rewritten Sep 9, 2026) ----------
   THE RULE (Mo, Sep 9 2026 — the Aug 21 "1st logo on every debut-year card" rule was WRONG and is retired):
   a card carries the 1st Bowman logo only if it is the player's FIRST Bowman-family card of its kind —
   first non-auto card = 1st Bowman Chrome, first autograph = 1st Bowman Auto — and never again afterwards,
   same year or not (Holliday/Arquette: 1sts in May's 2026 Bowman; their Sept 2026 Bowman Chrome BCPs are NOT
   1sts). A 1st Bowman is not a rookie card. Calling a card a 1st when it is not is a site-trust breakdown.
   The logic lives in tools/first-bowman.mjs (audit()) and is shared here so the two can never disagree:
     first-bowman-contradiction  first:true on a card whose player has an earlier same-kind card (data/sets
                                 release order, or the set's firstAudit.externalPriors) or on an MLB base-set card
     first-bowman-unverified     a Bowman-family set with 1st tags on page but no firstAudit.verified (WARN)
     bangers-tag-stray           board:true on a name not on the CURRENT board (entryDates minus departures)
     bangers-tag-missing         a current board name in a current-year Bowman-family set without board:true
     first-bowman-render         a renderer that derives the 1ST BOWMAN tag from anything but card.first
     sets-json-invalid/schema    data/sets/*.json must parse and carry set/slug/groups/cards{n,player|name}   */
try {
  const setsDir = path.join(REPO, "data/sets");
  const setFiles = fs.existsSync(setsDir) ? fs.readdirSync(setsDir).filter(f => f.endsWith(".json")) : [];
  for (const f of setFiles) {
    const rel = "data/sets/" + f;
    let d; try { d = JSON.parse(read(rel)); } catch (e) { add("FAIL", "sets-json-invalid", rel, e.message); continue; }
    if (!d.set || !d.slug || !Array.isArray(d.groups)) { add("FAIL", "sets-json-schema", rel, "missing set/slug/groups"); continue; }
    for (const g of d.groups) for (const c of (g.cards || [])) if (!c.n || !(c.player || c.name)) { add("FAIL", "sets-json-schema", rel, `${g.key || g.title}: card without n/player (or n/name — Pokémon sheets, Oct 24 2026)`); break; }
    if (/\bbowman\b/i.test(d.set) && d.groups.some(g => (g.cards || []).some(c => c.first)) && !(d.firstAudit && d.firstAudit.verified))
      add("WARN", "first-bowman-unverified", rel, "carries 1st tags but no firstAudit.verified — run the prior-set check (tools/first-bowman.mjs) against checklists outside data/sets before trusting them");
  }
  const fb = await import(pathToFileURL(path.join(REPO, "tools/first-bowman.mjs")).href);
  const r = fb.audit({ apply: false, repo: REPO });
  for (const x of r.findings) {
    if (x.level === "FAIL") add("FAIL", x.code, x.set, x.msg);
    else if (x.code === "bangers-tag-stray" || x.code === "bangers-tag-missing") add("FAIL", x.code, x.set, x.msg + " — run `node tools/first-bowman.mjs --apply`");
    else if (x.level === "FIX") add("FAIL", "first-bowman-unapplied", x.set, x.msg + " — run `node tools/first-bowman.mjs --apply`");
  }
  // renderers: the 1ST BOWMAN tag may only come from card.first
  for (const rf of ["js/set-checklist.js", "tools/build-bcb26-index.mjs"]) {
    const src = fs.existsSync(path.join(REPO, rf)) ? read(rf) : "";
    if (/\(c\.first\s*\|\|\s*c\.board\)|u\.board\s*\?\s*'<span class="tag board">BANGERS<\/span><span class="tag first">/.test(src))
      add("FAIL", "first-bowman-render", rf, "renders the 1ST BOWMAN tag from board membership — it must come from card.first only");
  }
  if (!setFiles.length) add("WARN", "sets-missing", "data/sets", "no checklist files found");
} catch (e) { add("WARN", "first-bowman-check-error", "tools/site-auditor", e.message); }

/* ---------- 11. Placeholder copy vs live features (auditor-placeholder-rule, applied Sep 2 2026) ----------
   Mo found three whole classes of stale placeholder copy on the homepage Aug 31 that the sweep never saw.
   Every feature these phrases wait on is LIVE (engine since Aug, indices Aug 24, Vault, /api/comps), so
   any feature-placeholder is a FAIL. "Coming soon" is a WARN only: it can be honest on a pre-release
   product page, and the per-product release registry the proposal named does not exist yet — the
   released-product half of this rule waits for that file rather than guessing from copy. */
const PLACEHOLDER_FAIL = [
  [/see live comps/i, "'See live comps' — /api/comps has been live since Jul 28; wire the ask or mark the cell"],
  [/\bcomps?\s+TBD\b/i, "'comps TBD' — sold comps are pullable (SCP/PriceCharting); mark it or label it"],
  [/\bonce [^.<]{0,60}?\bis connected\b/i, "'once … is connected' — the engine/Vault/indices are all connected"],
  [/\bwhen the (?:price )?engine (?:goes|is) live\b/i, "engine-pending copy — the engine has been live since August"],
  // B70 (Night Crew, Oct 14 2026 — Fewer, Realer, R35: zero placeholders live). Generator output that a crawler or a
  // no-JS reader sees verbatim: the old sealed-row filler and a label glued to the next word in the plain read.
  [/first mark tonight/i, "'first mark tonight' filler — leave the cell empty for the script, or print what is true (build-sealed-rows.mjs)"],
  [/class="pr-eb">[^<]*<\/span><span/, "plain-read label glued to the verdict ('The plain readSliding' in page text) — re-bake with the space"],
  [/class="sealed-(?:price|box30|idx30)">\s*(?:—|&mdash;)\s*</, "lone '—' in a sealed price cell — leave it empty for the script or print 'No ask mark'"],
];
const PLACEHOLDER_WARN = [[/\bcoming soon\b/i, "'Coming soon' — verify the product/feature is still unreleased"]];
// B70: a visible date pill/badge more than 30 days old reads as abandoned (the home rail's bare "Dec 12" was the
// example). A badge that names a future date ("due Dec 12", "next …", "until …") is exempt. No year → this year,
// or last year when that would put it more than 60 days ahead.
const BADGE_RE = /class="[^"]*\b(?:pill|badge|bb-badge)\b[^"]*">([^<]{0,60})</g;
const MON = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
const NOW = Date.now();
function badgeAgeDays(t) {
  if (/\b(?:due|next|until|by|from)\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i.test(t)) return null;
  const m = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2})(?:,?\s+(20\d\d))?/.exec(t);
  if (!m) return null;
  const y0 = new Date(NOW).getUTCFullYear();
  let d = Date.UTC(m[3] ? +m[3] : y0, MON[m[1]], +m[2]);
  if (!m[3] && d - NOW > 60 * 864e5) d = Date.UTC(y0 - 1, MON[m[1]], +m[2]);
  return (NOW - d) / 864e5;
}
for (const f of pages) {
  const text = markup(f).replace(/<!--[\s\S]*?-->/g, "");
  for (const [re, why] of PLACEHOLDER_FAIL) { const m = text.match(re); if (m) add("FAIL", "placeholder-copy", f, `${why}: "${m[0].slice(0, 80)}"`); }
  for (const [re, why] of PLACEHOLDER_WARN) { const m = text.match(re); if (m) add("WARN", "placeholder-copy", f, `${why}: "${m[0].slice(0, 80)}"`); }
  for (const m of text.matchAll(BADGE_RE)) { const age = badgeAgeDays(m[1]); if (age != null && age > 30) add("FAIL", "stale-date-badge", f, `badge "${m[1].trim().slice(0, 50)}" is ${Math.round(age)} days old — date it as due, update it, or drop it`); }
}

/* ---------- 12. Feed / line integrity (auditor-feed-line-rule, applied Sep 2 2026) ----------
   From the Aug 31 Sapphire bug: 10 of 16 chrome queries lacked -sapphire and the Vault could chart Chrome
   prices on Sapphire cards. LINE tokens checked: sapphire, auto. Three deterministic checks:
     feed-line-unguarded   a chrome-line feed (cardType chrome-* or "bowman … chrome" query) whose label is not
                           sapphire must exclude sapphire in its query (-sapphire)
     feed-line-label       a feed's label and the POSITIVE tokens of its query must agree on sapphire/auto
     track-feed-line       a page Track button's data-name and its data-feed's label must agree on sapphire/auto
   Pokémon (tcg-single) feeds carry neither token and pass trivially. */
const lineTokens = s => { s = String(s || "").toLowerCase(); return { sapphire: /\bsapphire\b/.test(s), auto: /\bautos?\b|\bautographs?\b/.test(s) }; };
const posQueryTokens = q => String(q || "").split(/\s+/).filter(t => t && !t.startsWith("-")).join(" ");
const feedMap = new Map();
try {
  const wl = JSON.parse(read("data/watchlist.json"));
  for (const c of wl.cards || []) {
    feedMap.set(c.id, c);
    const label = lineTokens(c.label), pos = lineTokens(posQueryTokens(c.query));
    const chromeLine = /^chrome/.test(String(c.cardType || "chrome-auto")) || /\bbowman\b.*\bchrome\b/i.test(c.query || "");
    if (chromeLine && !label.sapphire && !/(^|\s)-sapphire\b/i.test(c.query || ""))
      add("FAIL", "feed-line-unguarded", "data/watchlist.json", `${c.id}: chrome-line query has no -sapphire exclusion — Sapphire listings can price this feed`);
    for (const t of ["sapphire", "auto"])
      if (label[t] !== pos[t]) add("FAIL", "feed-line-label", "data/watchlist.json", `${c.id}: label ${label[t] ? "has" : "lacks"} '${t}' but query ${pos[t] ? "has" : "lacks"} it (label="${c.label}")`);
  }
} catch (e) { add("FAIL", "feed-line-check-error", "data/watchlist.json", e.message); }
for (const f of pages) {
  for (const m of read(f).matchAll(/<button[^>]*sch-track-card[^>]*>/g)) {
    const b = m[0];
    const feedId = (b.match(/data-feed="(?:ebay:)?([^"]+)"/) || [])[1];
    if (!feedId) continue;
    const name = (b.match(/data-name="([^"]*)"/) || [])[1] || "";
    const feed = feedMap.get(feedId);
    if (!feed) { add("FAIL", "track-feed-missing", f, `data-feed ${feedId} is not in data/watchlist.json (name="${name}")`); continue; }
    const a = lineTokens(name), c = lineTokens(feed.label);
    for (const t of ["sapphire", "auto"])
      if (a[t] !== c[t]) add("FAIL", "track-feed-line", f, `button "${name}" ${a[t] ? "is" : "is not"} '${t}' but feed ${feedId} ${c[t] ? "is" : "is not"} — the Vault would chart the wrong line`);
  }
}

/* ---------- 13. z-index layering contract (auditor-zindex-rule, applied Sep 2 2026) ----------
   Aug 30: the Vault chooser (z 410) sat dead behind every index page's .ovl (z 500). Contract: on any page
   that loads an injected overlay widget, the page's highest z-index must stay BELOW the widget's lowest.
   Widget z values are read from the script itself, so a widget change re-derives the bar automatically. */
const OVERLAY_WIDGETS = ["js/vault-track.js"];
const zValues = s => [...String(s).matchAll(/z-index\s*:\s*(-?\d+)/g)].map(m => parseInt(m[1], 10));
for (const w of OVERLAY_WIDGETS) {
  let wz; try { wz = zValues(read(w)); } catch { add("WARN", "zindex-widget-missing", w, "widget script not on disk"); continue; }
  if (!wz.length) continue;
  const floor = Math.min(...wz);
  const inc = new RegExp("/" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(\\?|\"|')");
  for (const f of pages) {
    const html = read(f);
    if (!inc.test(html)) continue;
    const pz = zValues(html.replace(/<script[\s\S]*?<\/script>/g, "")); // page CSS + inline styles; JS strings excluded
    const top = pz.length ? Math.max(...pz) : 0;
    if (top >= floor) add("FAIL", "zindex-contract", f, `page z-index ${top} >= ${w} floor ${floor} — an overlay would cover the widget (Aug 30 bug class)`);
  }
}

/* ---------- 14. Nav CSS contract (auditor-nav-css-rule, applied Sep 2 2026) ----------
   Aug 24 (twice): injected nav HTML landed on pages missing the nav CSS and rendered as raw links; the
   nav-drift check compares only the HTML block. Any page with NAV markers must define, in its own <style>:
   .nav-links display:flex at top level, .nav-hamburger display:none at top level, and one @media block
   that flips them (.nav-links none / .nav-hamburger flex). The proposal's ">= 3 media blocks" count is not
   enforced: about/privacy/affiliate-disclosure carry two and render correctly, so the count is not a contract. */
for (const f of pages) {
  const html = read(f);
  if (!html.includes("<!-- NAV:START -->")) continue;
  const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join("\n");
  const missing = [];
  if (!/\.nav-links\s*\{[^}]*display\s*:\s*flex/.test(css)) missing.push(".nav-links{display:flex}");
  if (!/\.nav-hamburger\s*\{[^}]*display\s*:\s*none/.test(css)) missing.push(".nav-hamburger{display:none}");
  const medias = [...css.matchAll(/@media[^{]*\{([\s\S]*?)\}\s*\}/g)].map(m => m[1]);
  if (!medias.some(b => /\.nav-links\s*\{[^}]*display\s*:\s*none/.test(b) && /\.nav-hamburger\s*\{[^}]*display\s*:\s*flex/.test(b)))
    missing.push("@media mobile flip (.nav-links none / .nav-hamburger flex)");
  if (missing.length) add("FAIL", "nav-css-missing", f, `NAV block present but page CSS lacks ${missing.join(", ")} — nav renders as raw links`);
}

/* ---------- 15. Above-the-fold conversion coverage (Mo's directive, Sep 17 2026) ----------
   /pokemon-30th-anniversary-2026 is a top landing page and shipped with no way to buy the ETB
   above the fold — the only eBay links sat ~150 lines down, under the lineup table. A sweep found
   58 pages with the same shape. eBay is the primary monetization lane on this site (Topps direct is
   retired; the Fanatics store link was restored Sep 27 2026 as a secondary CTA), so a commercial page that does not offer its product where the
   reader lands is giving away the one reliable line of income.

   Contract: every commercial page carries at least one EPN-tagged eBay link above the fold —
   before the second <section> and before the second <h2> of the body. Pages that are genuinely
   not commercial are named in CONVERSION_EXEMPT, so the exemption is a decision on the record
   rather than an accident. The fix is tools/build-buy-strip.mjs; the config is data/buy-strip.json. */
const CONVERSION_EXEMPT = new Set([
  // Dec 30 2026 (hobby-first ruling, build order 2): home-v2 is the noindex preview derived byte-for-byte from the exempt
  // home (tools/lib/home-v2.mjs previewFromIndex); screen 1 is now the line and "Pick your set", so it gets the home's exemption.
  "home-v2",
  // utility / app / legal — nothing to sell on them
  "about", "privacy", "affiliate-disclosure", "blog", "index", "research", "watchlist", "cards",
  "track-record", "how-prices-work", "set-index-preview", "indices",
  // /auctions builds its own affiliate rows client-side from /api/auctions
  "auctions",
  // /deals builds its own affiliate rows client-side from /api/deals (Oct 23 2026) — every row IS an EPN link
  "deals",
  // service + tool pages: the honest CTA is not a product (revisit if that changes)
  "psa-grading-guide", "tag-grading-guide", "hobby-box-roi-calculator",
  // Amazon lane (supplies) — the Associates account needs the volume, see epn-mkevt-fix notes
  "best-card-supplies",
  // "index" (the home) stays exempt from the strip check only because it carries the SEALED column on the
  // index board instead (js/home.js sealedCell, Sep 26 2026) — check 15b below verifies that directly.
  // bowman-bangers left this list on Sep 26 2026: it is a top-10 lander and the board is the 1st Bowman
  // Chrome Auto class, so the Chrome hobby box is its sealed product (data/buy-strip.json).
]);
{
  let stripCfg = null;
  try { stripCfg = JSON.parse(fs.readFileSync(path.join(REPO, "data/buy-strip.json"), "utf8")); }
  catch { add("WARN", "buy-strip-config-missing", "data/buy-strip.json", "conversion strip config not readable — coverage is unenforced"); }

  for (const f of pages) {
    const slug = f.replace(/\.html$/, "");
    if (CONVERSION_EXEMPT.has(slug)) continue;
    const body = (markup(f).split(/<body[^>]*>/)[1] || "")
      .replace(/<style[\s\S]*?<\/style>/g, "")
      .replace(/<!--[\s\S]*?-->/g, "");
    const m = body.match(/https?:\/\/(?:www\.)?ebay\.com\/(?:sch|itm)\/[^"' <>]*campid=5339155990/);
    if (!m) {
      add("FAIL", "conversion-missing", f, "commercial page carries no EPN eBay link at all — nothing on it can earn");
      continue;
    }
    const before = body.slice(0, m.index);
    const sections = (before.match(/<section\b/g) || []).length;
    const h2 = (before.match(/<h2\b/g) || []).length;
    if (sections > 1 || h2 > 1)
      add("FAIL", "conversion-below-fold", f, `first eBay link sits ${sections} section(s) / ${h2} h2(s) deep — a reader who lands here sees no way to buy. Fix: add the page to data/buy-strip.json and run tools/build-buy-strip.mjs`);
  }

  // 15b. The home is exempt from the strip because its conversion surface is the SEALED column on the
  // index board (one gold eBay button per ticker, customid=home-<ticker>). If the board bake ever drops it,
  // the front door has no way to buy again — the exact gap the Sep 26 2026 EPN read found.
  // Home v2 (Oct 23 2026): the same links ride on the index box rows (data-buy, tools/lib/home-v2.mjs) and the
  // selected row's button under the chart — same customid prefix, same count.
  {
    const home = markup("index.html");
    const n = (home.match(/customid=home-[a-z0-9]+/g) || []).length;
    if (n < 8) add("FAIL", "home-sealed-column", "index.html", `index board carries ${n} sealed-product eBay links (expected one per live ticker, >= 8) — run tools/build-home.mjs`);
  }

  // 15c. R26 (Sep 26 2026): every commercial page carries the email capture — the list is the retention number,
  // and the top landers had no form at all until today. Fix: node tools/build-signup.mjs
  if (stripCfg) for (const slug of Object.keys(stripCfg.pages || {})) {
    const f = slug + ".html";
    if (!fs.existsSync(path.join(REPO, f))) continue;
    const raw = read(f);
    if (!/class="sch-signup"/.test(raw) && !/api\/subscribe/.test(raw))
      add("FAIL", "signup-missing", f, "commercial page carries no email capture (R26) — run tools/build-signup.mjs");
  }

  // The strip is machine-owned: a page in the config must actually carry the block.
  if (stripCfg) for (const slug of Object.keys(stripCfg.pages || {})) {
    const f = slug + ".html";
    if (!fs.existsSync(path.join(REPO, f))) { add("FAIL", "buy-strip-orphan", "data/buy-strip.json", `config names ${f}, which is not on disk`); continue; }
    if (!read(f).includes("<!-- BUYSTRIP:START")) add("FAIL", "buy-strip-missing", f, "page is in data/buy-strip.json but has no BUYSTRIP block — run tools/build-buy-strip.mjs");
  }
}

/* ---------- chart links point at the card they name (Sep 19 2026) ----------
   Caught live by Mo: the DR25 chase row for "Team Rocket's Mewtwo ex SIR #231/182 Destined Rivals"
   linked to /ascended-heroes#engine-tr-mewtwo-ex-sir — a DIFFERENT card in a different set that
   happens to share a slug. A reader clicking a price row landed on another set's chart. The engine
   block states its own set in .cp-eyebrow ("Engine-tracked · Ascended Heroes · re-priced nightly"),
   so the set the link lands on is checkable against the set the row names. No hardcoded map. */
{
  const blockSet = new Map(); // "host#id" -> set name printed on the block
  for (const f of pages) {
    const p = read(f);
    for (const m of p.matchAll(/id="engine-([^"]+)"[\s\S]{0,4000}?class="cp-eyebrow">([^<]*)</g)) {
      const eyebrow = m[2].replace(/&middot;/g, "·").split("·").map(s => s.trim()).filter(Boolean);
      // "Engine-tracked · <Set> · re-priced nightly" — the set is the middle token
      if (eyebrow.length >= 2) blockSet.set(f.replace(/\.html$/, "") + "#" + m[1], eyebrow[1]);
    }
  }
  for (const f of pages) {
    const p = read(f);
    for (const cell of p.match(/<td class="card">[\s\S]*?<\/td>/g) || []) {
      const nm = (cell.match(/data-card-name="([^"]*)"/) || [])[1];
      if (!nm) continue;
      const name = nm.replace(/&#x27;/g, "'").replace(/&amp;/g, "&").toLowerCase();
      for (const href of new Set([...cell.matchAll(/href="\/([a-z0-9-]+)#engine-([^"]+)"/g)].map(m => m[1] + "#" + m[2]))) {
        const target = blockSet.get(href);
        if (target === undefined) {
          add("FAIL", "chart-link-dangling", f, `row "${nm}" links to /${href}, which has no such engine block`);
        } else if (!name.includes(target.toLowerCase())) {
          add("FAIL", "chart-link-cross-set", f, `row "${nm}" links to /${href}, an engine block for ${target} — different set, wrong card. Drop the link or point it at this card's own chart.`);
        }
      }
    }
  }
}

/* ---------- report ---------- */
const fails = findings.filter(x => x.level === "FAIL");
const warns = findings.filter(x => x.level === "WARN");
if (JSON_OUT) {
  console.log(JSON.stringify({ date: new Date().toISOString().slice(0, 10), pages: pages.length, fails, warns,
    remoteImageHosts: Object.fromEntries(remoteHosts) }, null, 1));
} else {
  console.log(`Site-auditor deterministic sweep — ${new Date().toISOString().slice(0, 10)}`);
  console.log(`${pages.length} pages scanned · FAIL: ${fails.length} · WARN: ${warns.length}`);
  for (const x of fails) console.log(`  [FAIL] ${x.check} · ${x.file} — ${x.detail}`);
  for (const x of warns) console.log(`  [WARN] ${x.check} · ${x.file} — ${x.detail}`);
  if (remoteHosts.size) console.log(`  remote image hosts: ${[...remoteHosts.entries()].map(([h, n]) => `${h}(${n})`).join(" · ")}`);
}
process.exit(fails.length ? 1 : 0);
