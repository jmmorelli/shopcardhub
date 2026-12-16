#!/usr/bin/env node
/*
 * build-nav.js — single-source nav generator for ShopCardHub.
 *
 * Reads data/nav.json and rewrites the nav region of every top-level *.html page
 * between the marker comments:
 *     <!-- NAV:START -->  ...generated nav...  <!-- NAV:END -->
 *
 * Generates BOTH the desktop dropdown nav and the mobile accordion drawer from
 * the one config, plus a small injected <style> + <script> controller
 * (hamburger toggle, accordion, site search, active-page highlight).
 *
 * First run (no markers yet): finds the existing `<nav class="nav">…</nav>` +
 * `<div class="mobile-nav" …>…</div>` block, wraps it in markers, and replaces it.
 * Re-running is idempotent — it just rewrites between the markers.
 *
 * Also strips the legacy inline "Mobile nav toggle" IIFE from each page so the
 * single injected controller is the only handler (no double-binding).
 *
 * Zero dependencies. Run from the repo root:  node tools/build-nav.js
 * Flags: --check  (report only, write nothing)
 */

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { compactNav, isTemplateCardPage } from './lib/nav-compact.mjs';   // Q-098: compact menu on the template's static card pages

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const CHECK_ONLY = process.argv.includes('--check');

const NAV_START = '<!-- NAV:START -->';
const NAV_END = '<!-- NAV:END -->';

// Pages that do NOT carry the site nav (internal tool dashboard).
const SKIP = new Set(['card-dungeon.html']);

const cfg = JSON.parse(readFileSync(join(ROOT, 'data', 'nav.json'), 'utf8'));

/* ---------- helpers ---------- */
const normKey = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// B74 (phone teardown, CoS + Mo Oct 14): the baked card pages (card-*.html, e.g. /card-ethan-holliday) are searchable
// as cards, labelled from their own <title> ("Ethan Holliday — 1st Bowman Chrome Auto"), and they list ahead of pages.
// A card page that vercel.json redirects away is left out; nav.json's "Card chart: …" rows for the same URL are skipped.
const STATIC_PAGES = {};
const PAGE_MARK = {};   // Q-063: hand-built card page URL → [raw engine mark, mark date] as the page prints it
function cardPages() {
  let redirected = new Set();
  try { redirected = new Set((JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8')).redirects || []).map((r) => r.source)); } catch (e) {}
  const dec = (x) => x.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const out = [];
  for (const f of readdirSync(ROOT).filter((x) => /^card-.+\.html$/.test(x)).sort()) {
    const href = '/' + f.replace(/\.html$/, '');
    if (redirected.has(href)) continue;
    const html = readFileSync(join(ROOT, f), 'utf8');
    // Night Crew Oct 26: the template's static pages (<main … data-card-id="…">, ~600 from Oct 26) are searched through
    // /data/card-search.json like every other card, and opened through js/card-pages.json (written below). Listing them here
    // too would put ~600 rows into the NAV block of every page.
    const sid = html.match(/<main class="cdp"[^>]*data-card-id="([a-z0-9-]+)"/);
    if (sid) { STATIC_PAGES[sid[1]] = href; continue; }
    const m = html.match(/<title>([^<]*)<\/title>/i);
    if (!m) continue;
    const parts = dec(m[1]).split(/\s+[—|]\s+/);
    if (!parts[0]) continue;
    // Q-063 (Build Loop, Nov 27 2026; NC SRCH-PX): the raw engine mark and its date this page prints (#cp-mark, #cp-mark-d,
    // baked by tools/build-card-pages.mjs) ride in js/card-pages.json pages rows, so search prints the same dated price.
    const pm = html.match(/id="cp-mark">\$([0-9][0-9,]*(?:\.[0-9]+)?)</), pd = html.match(/id="cp-mark-d">engine mark · (\d{4}-\d\d-\d\d)</);
    if (pm && pd) PAGE_MARK[href] = [Number(pm[1].replace(/,/g, '')), pd[1]];
    out.push({ t: parts[0], s: parts[1] || '', u: href, c: 1, n: normKey(parts[0] + ' ' + (parts[1] || '') + ' ' + href.replace(/[\/-]/g, ' ')) });
  }
  return out;
}

function buildSearchIndex() {
  const seen = new Set();
  const out = [];
  for (const c of cardPages()) { seen.add(c.u); out.push(c); }
  const add = (label, href) => {
    if (!href || seen.has(href)) return;
    seen.add(href);
    // strip simple emoji/symbol prefixes from labels for clean display
    const t = label.replace(/\s+/g, ' ').trim();
    out.push({ t, u: href, n: normKey(t + ' ' + href.replace(/[\/-]/g, ' ')) });
  };
  add(cfg.home.label, cfg.home.href);
  for (const cat of cfg.categories) {
    add(cat.label.replace(/&amp;/g, '&'), cat.href);
    // skip allLink entries ("All Baseball →" etc.) — hub anchors, noise in search
    for (const g of cat.groups) for (const l of g.links) if (!l.allLink) add(l.label, l.href);
  }
  for (const e of cfg.searchExtra || []) add(e.label, e.href);
  return out;
}

/* ---------- shared: optional target/rel attrs (external links) ---------- */
const extAttrs = (o) => (o.target ? ` target="${o.target}"` : '') + (o.rel ? ` rel="${o.rel}"` : '');

/* ---------- labels as painted (Cupertino run 2, Nov 1 2026; R46 + DESIGN-SYSTEM.md "Navigation") ----------
   nav.json is unchanged and the search index still reads its raw labels. In the bar and the menus the labels are drawn
   plain: no emoji (📬 ⚾ ⭐ …) and "›" instead of "→" on the "All …" links. Each link's `style` (one color per set) is
   no longer painted either: color on this site means a move (green/red) or a link (the one accent), never decoration. */
const navLabel = (s) => String(s).replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s*→\s*$/, ' ›').replace(/\s+/g, ' ').trim();

/* ---------- desktop nav ---------- */
function linkAttrs(l) {
  const cls = l.allLink ? ' class="dd-all"' : (l.money ? ' class="dd-money"' : '');
  return cls + extAttrs(l);
}

function buildFooter(cat) {
  if (!cat.footer) return '';
  let links = '';
  for (const l of cat.footer.links) {
    links += `<a href="${l.href}"${linkAttrs(l)}>${navLabel(l.label)}</a>`;
  }
  const lbl = cat.footer.label ? `<span class="dd-foot-label">${navLabel(cat.footer.label)}</span>` : '';
  return `\n          <div class="dd-foot">${lbl}${links}</div>`;
}

function buildDesktop() {
  let items = '';
  for (const cat of cfg.categories) {
    let dd = '';
    if (cat.mega) {
      // mega panel: each group renders as a column
      dd += `\n          <div class="dd-cols">`;
      for (const g of cat.groups) {
        dd += `\n            <div class="dd-col">\n              <div class="dd-label">${navLabel(g.label)}</div>`;
        for (const l of g.links) {
          dd += `\n              <a href="${l.href}"${linkAttrs(l)}>${navLabel(l.label)}</a>`;
        }
        dd += `\n            </div>`;
      }
      dd += `\n          </div>`;
    } else {
      cat.groups.forEach((g, gi) => {
        if (gi > 0) dd += `\n          <hr>`;
        dd += `\n          <div class="dd-label">${navLabel(g.label)}</div>`;
        for (const l of g.links) {
          dd += `\n          <a href="${l.href}"${linkAttrs(l)}>${navLabel(l.label)}</a>`;
        }
      });
    }
    dd += buildFooter(cat);
    items += `
        <div class="nav-item">
          <a href="${cat.href}" aria-haspopup="true">${cat.label}</a>
          <div class="nav-dropdown${cat.mega ? ' nav-mega' : ''}">${dd}
          </div>
        </div>`;
  }
  const cta = cfg.cta;
  return `  <nav class="nav">
    <div class="nav-inner">
      <a class="logo" href="${(cfg.brand && cfg.brand.href) || "/"}" style="text-decoration:none;" aria-label="ShopCardHub — home">${cfg.brand.html}</a>
        <div class="nav-search nav-search-m" id="nav-search-mobile">
          <input type="search" class="nav-search-input" id="nav-search-input-m" placeholder="Search cards" aria-label="Search cards and pages" autocomplete="off" enterkeyhint="search">
          <div class="nav-search-results" id="nav-search-results-m" role="listbox"></div>
        </div>
      <div class="nav-links">${items}
        <div class="nav-search" id="nav-search-desktop">
          <input type="text" class="nav-search-input" id="nav-search-input-d" placeholder="Search cards…" aria-label="Search the site" autocomplete="off">
          <div class="nav-search-results" id="nav-search-results-d" role="listbox"></div>
        </div>
${cfg.cta2 ? `        <a href="${cfg.cta2.href}"${extAttrs(cfg.cta2)} class="nav-cta nav-cta2">${navLabel(cfg.cta2.label)}</a>\n` : ""}        <a href="${cta.href}"${extAttrs(cta)} class="nav-cta">${cta.label}</a>
      </div>
      <button class="nav-hamburger" id="hamburger" aria-label="Open menu" aria-expanded="false">
        <span></span><span></span><span></span>
      </button>
    </div>
  </nav>`;
}

/* ---------- mobile drawer (accordion) ---------- */
function buildMobile() {
  let groups = '';
  cfg.categories.forEach((cat, ci) => {
    const panelId = `mg-${ci}`;
    const multi = cat.groups.length > 1;
    let body = '';
    for (const g of cat.groups) {
      if (multi) body += `\n        <div class="m-sublabel">${navLabel(g.label)}</div>`;
      for (const l of g.links) {
        const cls = l.allLink ? ' class="m-all"' : '';
        body += `\n        <a href="${l.href}"${cls}${extAttrs(l)}>${navLabel(l.label)}</a>`;
      }
    }
    // category footer links (e.g. COMC inventory) go last in the mobile panel
    if (cat.footer) {
      for (const l of cat.footer.links) {
        body += `\n        <a href="${l.href}" class="m-money"${extAttrs(l)}>${navLabel(l.label)}</a>`;
      }
    }
    groups += `
      <div class="m-group">
        <button class="m-group-btn" aria-expanded="false" aria-controls="${panelId}">${cat.label}<span class="m-group-chevron">▾</span></button>
        <div class="m-group-panel" id="${panelId}">${body}
        </div>
      </div>`;
  });
  const cta = cfg.cta;
  return `<!-- ═══ MOBILE DRAWER ═══ -->
<div class="mobile-nav" id="mobile-nav" aria-hidden="true">
  <a href="${cfg.home.href}" class="m-home">${cfg.home.label}</a>${groups}
${cfg.cta2 ? `  <a href="${cfg.cta2.href}"${extAttrs(cfg.cta2)} class="m-cta m-cta-outline">${navLabel(cfg.cta2.mobileLabel || cfg.cta2.label)}</a>\n` : ""}  <a href="${cta.href}"${extAttrs(cta)} class="m-cta">${navLabel(cta.mobileLabel || cta.label)}</a>
</div>`;
}

/* ---------- injected style ---------- */
function buildStyle() {
  return `<style>
  /* === NAV (generated by tools/build-nav.js — do not hand-edit between NAV markers) === */
  .nav-search { position:relative; margin-left:8px; }
  /* Cupertino run 7 (Nov 6 2026, CSS payback ruled Nov 4): the declarations the "Global nav look" section below
     overrides on every page are gone from here (fonts, colours, borders, glows, the green money links, the caps
     labels). What is left is the bones that section does not set. Computed styles checked unchanged, element by
     element, with the menus, the phone menu and the search results open. */
  .nav-search-input { width:150px; transition:width .2s, border-color .2s; outline:none; }
  .nav-search-input:focus { width:240px; }
  /* Night Crew Oct 1 (B22/B25): desktop nav labels never wrap, so the bar keeps one height, and the search box grows
     less on narrow desktops so the two buttons never squeeze */
  @media (min-width:1024px) { .nav-links .nav-item > a, .nav-links .nav-cta { white-space:nowrap; } .nav-links .nav-cta { flex-shrink:0; } }
  @media (max-width:1180px) { .nav-search-input:focus { width:190px; } }
  .nav-search-results { position:absolute; top:calc(100% + 6px); right:0; min-width:240px; display:none; z-index:320; max-height:340px; overflow-y:auto; }
  .nav-search-results.show { display:block; }
  .nav-search-results a { display:block; text-transform:none; }
  .nav-search-results a:hover, .nav-search-results a.sel { color:var(--text-head); text-decoration:none; }
  .nav-search-results .ns-h { margin-top:4px; }
  .nav-search-results a small { display:block; font-weight:400; color:var(--text-dim); margin-top:2px; }
  .nav-search-results .ns-empty { padding:10px 16px; color:var(--text-dim); }
  /* Night Crew Oct 6 (B45b): miss links were 81×14 on phones */
  .nav-search-results .ns-empty a { display:inline-flex; align-items:center; min-height:40px; padding:0; border:0; color:var(--accent); text-decoration:underline; }
  /* mega panel (Sports): groups render as columns */
  .nav-dropdown.nav-mega { left:-140px; min-width:0; width:max-content; max-width:min(880px, calc(100vw - 48px)); padding:14px 10px 12px; }
  .nav-mega .dd-cols { display:flex; flex-wrap:wrap; }
  .nav-mega .dd-col { min-width:190px; padding:0 8px; }
  /* panel footer */
  .dd-foot { display:flex; align-items:center; }
  .dd-foot-label { white-space:nowrap; }
  /* B74 (phone teardown, Oct 14): the phone search sits in the nav bar, not in the menu. Below 960 px (where the
     hamburger takes over) it fills the space between the logo and the menu button; 16 px text so iOS doesn't zoom.
     Its results open full width under the bar and run to the bottom of the screen (no 340 px cut-off). */
  .nav-search-m { display:none; }
  @media (max-width:959px) {
    .nav-inner > .nav-search-m { display:block; flex:1 1 auto; min-width:0; }
    .nav-search-m .nav-search-input, .nav-search-m .nav-search-input:focus { width:100%; letter-spacing:0; }
    .nav-search-m .nav-search-input::-webkit-search-decoration { -webkit-appearance:none; }
    .nav-search-m .nav-search-results { position:fixed; top:calc(var(--ds-nav-h, 58px) + 6px); left:8px; right:8px; min-width:0; max-height:calc(100vh - 80px); }
    .nav-search-m .nav-search-results a { padding:10px 14px; min-height:40px; }
  }
  /* B74: card rows lead the results, name left and the raw price right (one glance, no sub-line hunt) */
  .nav-search-results a.ns-c { display:grid; grid-template-columns:minmax(0,1fr) auto; column-gap:12px; align-items:center; }
  .nav-search-results a.ns-c .ns-t { min-width:0; color:var(--text-head); }
  .nav-search-results a.ns-c .ns-p { color:var(--text-head); text-align:right; white-space:nowrap; }
  .nav-search-results a.ns-c .ns-p small { display:block; margin-top:1px; font-size:11px; font-weight:400; color:var(--text-dim); }
  .m-home { padding-top:16px; }
  .m-group-btn { justify-content:space-between; width:100%; background:none; cursor:pointer; text-align:left; transition:color .15s; }
  .m-group-chevron { transition:transform .25s ease; }
  .m-group-btn[aria-expanded="true"] .m-group-chevron { transform:rotate(180deg); }
  .m-group-panel { max-height:0; overflow:hidden; transition:max-height .28s ease; }
  /* keyboard: a focused menu opens like a hovered one; Escape closes it (Night Crew, Sep 29) */
  .nav-item:focus-within .nav-dropdown { opacity:1; visibility:visible; transform:translateY(0); }
  .nav-item:focus-within > a .chevron { transform:rotate(180deg); }
  .nav-item.dd-shut .nav-dropdown { opacity:0; visibility:hidden; }
  .nav-item.dd-shut > a .chevron { transform:none; }
  /* === Global nav look (Cupertino run 2, Nov 1 2026 · DESIGN-SYSTEM.md "Navigation"; R46). A 44 px translucent bar
     (48 px on phones, --ds-nav-h in css/site-fixes.css §0) with no border; six plain items in sentence case at 14 px,
     no chevrons; the Tuesday Tape is a text link and Watchlist a quiet gray pill, so the page's own eBay button stays
     the one filled button on screen. Menus are solid panels (a blurred panel inside the blurred bar let the page show through): gray group labels, plain links, no per-set colors, no
     cyan rule. Same items, same links, same order, same search. Page CSS still styles the bones; these win on order. === */
  nav.nav { background:rgba(22,22,23,.8); -webkit-backdrop-filter:saturate(180%) blur(20px); backdrop-filter:saturate(180%) blur(20px); border-bottom:0; }
  @supports not ((-webkit-backdrop-filter:blur(1px)) or (backdrop-filter:blur(1px))) { nav.nav { background:rgba(22,22,23,.97); } }
  nav.nav .nav-inner { height:var(--ds-nav-h, 44px); padding:0 var(--ds-gutter, 24px); }
  nav.nav a.logo { font:600 19px/1 var(--ds-font, var(--fb)); letter-spacing:-.01em; text-transform:none; color:var(--text-head); margin:0; flex-shrink:0; }
  nav.nav .nav-links { gap:0; }
  nav.nav .nav-item > a, nav.nav .nav-links a.nav-cta2 { display:inline-flex; align-items:center; gap:0; min-height:44px; padding:0 10px; font:400 14px/1 var(--ds-font, var(--fb)) !important; letter-spacing:0; text-transform:none; color:var(--text) !important; background:none !important; border:0 !important; border-radius:0; margin:0; transition:color var(--ds-dur-ui, .2s) var(--ds-ease, ease); }
  nav.nav .nav-item > a:hover, nav.nav .nav-item:focus-within > a, nav.nav .nav-links a.nav-cta2:hover { color:var(--text-head) !important; background:none !important; text-decoration:none; transform:none; }
  nav.nav .nav-links a.nav-cta:not(.nav-cta2) { display:inline-flex; align-items:center; min-height:36px; padding:0 16px; margin-left:10px; border-radius:980px; background:var(--ds-surface-3, #2a2a2c) !important; color:var(--text-head) !important; font:600 14px/1 var(--ds-font, var(--fb)) !important; letter-spacing:0; text-transform:none; }
  nav.nav .nav-links a.nav-cta:not(.nav-cta2):hover { background:#3a3a3c !important; transform:none; }
  .nav-links .nav-item > a.nav-active, .mobile-nav a.nav-active { color:var(--text-head) !important; }
  nav.nav .nav-hamburger { flex-shrink:0; width:44px; height:44px; margin-right:-10px; gap:6px; }
  nav.nav .nav-hamburger span { width:18px; height:1.5px; background:var(--text-head); }
  nav.nav .nav-hamburger.open span:nth-child(1) { transform:translateY(7.5px) rotate(45deg); }
  nav.nav .nav-hamburger.open span:nth-child(3) { transform:translateY(-7.5px) rotate(-45deg); }
  /* menus */
  nav.nav .nav-dropdown { top:100%; border:0; border-radius:0 0 var(--ds-radius, 18px) var(--ds-radius, 18px); background:var(--ds-surface-1, #161617); -webkit-backdrop-filter:none; backdrop-filter:none; box-shadow:0 24px 48px rgba(0,0,0,.5); padding:16px 8px 14px; }
  nav.nav .nav-dropdown a { font:400 14px/1.3 var(--ds-font, var(--fb)); letter-spacing:0; text-transform:none; color:var(--text); padding:8px 12px; border-radius:8px; }
  nav.nav .nav-dropdown a:hover, nav.nav .nav-dropdown a:focus-visible { color:var(--text-head); background:rgba(255,255,255,.06); }
  nav.nav .nav-dropdown .dd-label, nav.nav .nav-mega .dd-col .dd-label { font:400 12px/1.33 var(--ds-font, var(--fb)); letter-spacing:0; text-transform:none; color:var(--text-dim); opacity:1; border-bottom:0; padding:4px 12px 8px; margin:0; }
  nav.nav .nav-dropdown a.dd-all { color:var(--accent); font-weight:400; }
  nav.nav .nav-dropdown a.dd-all:hover { color:var(--accent); }
  nav.nav .nav-dropdown a.dd-money, nav.nav .dd-foot a.dd-money { color:var(--text); font-weight:400; }
  nav.nav .nav-dropdown a.dd-money:hover { color:var(--text-head); background:rgba(255,255,255,.06); }
  nav.nav .dd-foot { border-top:0; margin:8px 12px 0; padding:8px 0 0; gap:8px; }
  nav.nav .dd-foot-label { font:400 12px/1.33 var(--ds-font, var(--fb)); letter-spacing:0; text-transform:none; color:var(--text-dim); opacity:1; }
  nav.nav .nav-dropdown hr { border-top-color:var(--border); }
  /* search: a quiet filled field, no outline until focus (the sitewide 2 px focus ring does that job) */
  nav.nav .nav-search-input { font:400 14px/1.2 var(--ds-font, var(--fb)); letter-spacing:0; color:var(--text-head); background:rgba(255,255,255,.08); border:1px solid transparent; border-radius:8px; padding:7px 10px; }
  nav.nav .nav-search-input:focus { border-color:transparent; background:rgba(255,255,255,.12); }
  nav.nav .nav-search-input::placeholder { color:var(--text-dim); opacity:1; }
  .nav-search-results { border:0; border-radius:12px; background:var(--ds-surface-1, #161617); -webkit-backdrop-filter:none; backdrop-filter:none; box-shadow:0 24px 48px rgba(0,0,0,.5); padding:6px; }
  .nav-search-results a { font:400 14px/1.3 var(--ds-font, var(--fb)); letter-spacing:0; color:var(--text); border-radius:8px; padding:8px 12px; }
  .nav-search-results a:hover, .nav-search-results a.sel { background:rgba(255,255,255,.08); }
  .nav-search-results .ns-h { font:400 12px/1.33 var(--ds-font, var(--fb)); letter-spacing:0; text-transform:none; color:var(--text-dim); border-top:0; padding:10px 12px 4px; }
  .nav-search-results a small, .nav-search-results .ns-empty { font-family:var(--ds-font, var(--fb)); font-size:12px; letter-spacing:0; }
  .nav-search-results a.ns-c .ns-p { font:600 14px/1.2 var(--ds-font, var(--fb)); }
  @media (max-width:959px) {
    nav.nav .nav-inner > .nav-search-m { margin:0 6px 0 14px; }
    nav.nav .nav-search-m .nav-search-input, nav.nav .nav-search-m .nav-search-input:focus { min-height:36px; font-size:16px; padding:6px 10px; }
  }
  /* phone menu: big plain rows on the bar's own gray, no rules between them */
  #mobile-nav { top:var(--ds-nav-h, 48px); background:var(--ds-surface-1, #161617); -webkit-backdrop-filter:none; backdrop-filter:none; padding:8px var(--ds-gutter, 16px) 40px; }
  #mobile-nav a.m-home, #mobile-nav .m-group-btn { display:flex; align-items:center; min-height:48px; padding:8px 0; border:0; font:600 24px/1.17 var(--ds-font, var(--fb)); letter-spacing:-.01em; text-transform:none; color:var(--text-head); }
  #mobile-nav .m-group { border-bottom:0; }
  #mobile-nav .m-group-chevron { font-size:12px; opacity:.5; color:var(--text-dim); }
  #mobile-nav .m-group-panel a { display:flex; align-items:center; min-height:44px; padding:6px 0 6px 2px; border:0; font:400 17px/1.3 var(--ds-font, var(--fb)); letter-spacing:0; text-transform:none; color:var(--text); }
  #mobile-nav .m-group-panel a:hover { color:var(--text-head); }
  #mobile-nav .m-group-panel .m-sublabel { font:400 12px/1.33 var(--ds-font, var(--fb)) !important; letter-spacing:0; text-transform:none; color:var(--text-dim); opacity:1; padding:16px 0 2px 2px; }
  #mobile-nav .m-group-panel a.m-all { color:var(--accent); font-weight:400; }
  #mobile-nav .m-group-panel a.m-money { color:var(--text); font-weight:400; }
  #mobile-nav a.m-cta { display:flex; align-items:center; justify-content:center; min-height:48px; margin-top:24px; padding:0 20px; border:0; border-radius:12px; background:var(--ds-surface-3, #2a2a2c); color:var(--text-head) !important; font:600 17px/1 var(--ds-font, var(--fb)); letter-spacing:0; text-transform:none; }
  #mobile-nav a.m-cta.m-cta-outline { margin-top:24px; margin-bottom:0; background:none; color:var(--accent) !important; font-weight:400; }
  #mobile-nav a.m-cta-outline + a.m-cta { margin-top:8px; }
  /* the home index board's sticky header sat under the old 58 px bar (the rail: css/terminal-shell.css) */
  #set-indices table.ib thead th { top:var(--ds-nav-h, 44px); }
  </style>`;
}

/* ---------- injected controller ---------- */
function buildScript(index) {
  const INDEX = JSON.stringify(index);
  return `<script>
/* === NAV controller (generated) — hamburger toggle + accordion + search + active page === */
(function(){
  /* keep wide menu panels on screen (Sep 29: the Indices / Tools & Guides panels ran past the right edge at 1024-1280px).
     Sep 30 (Night Crew): a closed panel is only invisible, not removed, so fitting on hover alone left the closed panels
     sticking out 101px at 1024 and the page scrolled sideways on 24 index pages. Every panel is fitted on load and resize too. */
  var fits = [];
  document.querySelectorAll('.nav-dropdown').forEach(function(dd){
    var host = dd.parentElement; if (!host) return;
    var fit = function(){ dd.style.marginLeft = ''; var r = dd.getBoundingClientRect(), vw = document.documentElement.clientWidth;
      if (!r.width) return;
      var shift = 0; if (r.right > vw - 16) shift = (vw - 16) - r.right; if (r.left + shift < 16) shift = 16 - r.left;
      if (shift) dd.style.marginLeft = shift + 'px'; };
    fits.push(fit); fit();
    host.addEventListener('mouseenter', fit); host.addEventListener('focusin', fit);
  });
  var fitT; window.addEventListener('resize', function(){ clearTimeout(fitT); fitT = setTimeout(function(){ fits.forEach(function(f){ f(); }); }, 150); });
  /* guide tables on phones (Night Crew, Sep 30): each cell carries its column name, so css/site-fixes.css §11 can stack a
     .roi-table that is wider than its box into one card per row (rank · name, then label/value pairs, then the links).
     Tables that fit stay tables. Same cells, same links, same order; nothing is hidden. */
  function roiStack(){
    if (!window.matchMedia || !window.matchMedia('(max-width:600px)').matches) return;
    document.querySelectorAll('table.roi-table').forEach(function(t){
      var w = t.parentElement; if (!w || t.classList.contains('rt-stack') || t.scrollWidth <= w.clientWidth + 1) return;
      var hs = Array.prototype.map.call(t.querySelectorAll('thead th'), function(th){ return th.textContent.replace(/\\s+/g,' ').trim(); });
      var lead = -1;
      hs.forEach(function(h, i){ if (lead < 0 && h && h !== '#') lead = i; });
      var mark = function(tr){
        if (tr.getAttribute('data-rt')) return; tr.setAttribute('data-rt', '1');
        Array.prototype.forEach.call(tr.children, function(td, i){
          var h = hs[i] || '', txt = td.textContent.replace(/\\s+/g,' ').trim();
          if (td.colSpan > 1 || i === lead) { td.classList.add('rt-lead'); return; }
          if (i < lead && txt.length <= 3) { td.classList.add('rt-rank'); return; }
          if (h) td.setAttribute('data-label', h);
          if (td.querySelector('a[href]') && txt.length < 60 && !td.querySelector('.verdict-tag')) td.classList.add('rt-act');
          else if (txt.length > 34) td.classList.add('rt-long');
        });
      };
      t.querySelectorAll('tbody tr').forEach(mark);
      /* rows that a page script fills in later (the track record's scorecard) are marked as they arrive */
      if (window.MutationObserver) t.querySelectorAll('tbody').forEach(function(tb){
        new MutationObserver(function(){ tb.querySelectorAll('tr').forEach(mark); }).observe(tb, { childList: true });
      });
      t.classList.add('rt-stack');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', roiStack); else roiStack();
  /* Escape closes an open menu and returns focus to its top link; the menu re-arms when the pointer or focus leaves */
  document.querySelectorAll('.nav-links .nav-item').forEach(function(it){
    var top = it.querySelector(':scope > a'); if (!it.querySelector('.nav-dropdown')) return;
    it.addEventListener('keydown', function(e){ if (e.key === 'Escape'){ it.classList.add('dd-shut'); if (top) top.focus(); } });
    it.addEventListener('mouseenter', function(){ it.classList.remove('dd-shut'); });
    it.addEventListener('focusout', function(e){ if (!it.contains(e.relatedTarget)) it.classList.remove('dd-shut'); });
  });
  var btn = document.getElementById('hamburger');
  var drawer = document.getElementById('mobile-nav');
  if (btn && drawer) {
    function closeDrawer(){ btn.classList.remove('open'); drawer.classList.remove('open'); btn.setAttribute('aria-expanded','false'); drawer.setAttribute('aria-hidden','true'); document.body.style.overflow=''; }
    btn.addEventListener('click', function(){
      var open = !drawer.classList.contains('open');
      btn.classList.toggle('open', open); drawer.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open)); drawer.setAttribute('aria-hidden', String(!open));
      document.body.style.overflow = open ? 'hidden' : '';
    });
    drawer.querySelectorAll('a').forEach(function(a){ a.addEventListener('click', closeDrawer); });
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && drawer.classList.contains('open')){ closeDrawer(); btn.focus(); } });
    drawer.querySelectorAll('.m-group-btn').forEach(function(b){
      b.addEventListener('click', function(){
        var exp = b.getAttribute('aria-expanded') === 'true';
        b.setAttribute('aria-expanded', String(!exp));
        var p = document.getElementById(b.getAttribute('aria-controls'));
        if (p) p.style.maxHeight = exp ? '' : p.scrollHeight + 'px';
      });
    });
  }
  var INDEX = ${INDEX};
  window.__schNav = INDEX; /* Q-069: the home search box (js/home-v2.js) matches guide pages from this list */
  function nk(s){ return s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(); }
  function setup(input, results){
    if (!input || !results) return;
    var sel = -1;
    // B74: the phone list is fixed under the bar; start it under the input and stop it at the screen's bottom edge
    function place(){ try { if (getComputedStyle(results).position !== 'fixed') return; var b = input.getBoundingClientRect().bottom + 6; results.style.top = b + 'px'; results.style.maxHeight = Math.max(160, window.innerHeight - b - 10) + 'px'; } catch (e) {} }
    function render(items){
      sel = -1;
      if (!input.value.trim()){ results.classList.remove('show'); results.innerHTML=''; return; }
      // Q-082 (Build Loop, Nov 28 2026; CoS M-1): a miss ends on our own page first, as the home box does (Q-071, Q-081): up to three
      // closest priced cards, the nearest set's index, one honest line; the eBay search stays, last.
      if (!items.length){ var mq = input.value.trim().slice(0,80), lc = CARDS ? loose(mq) : [], ls = looseSet(mq), mi = [];
        if (lc.length) mi = mi.concat([{h:'Closest cards we track'}], lc); if (ls) mi = mi.concat([{h:'Nearest set'}], [ls]);
        results.innerHTML = (mi.length ? rows(mi) : '') + '<div class="ns-empty">We don\u2019t track that card yet. <a href="/indices">What we track</a> · <a href="'+missUrl(mq)+'" target="_blank" rel="sponsored nofollow noopener" data-miss="1">See it on eBay ›</a></div>'; results.classList.add('show'); place(); var ml = results.querySelector('a[data-miss]'); if (ml) ml.addEventListener('click', function(){ ga('search_miss_click', { query: mq, location: 'header' }); }); if (CARDS) missEvent(mq); return; }
      results.innerHTML = rows(items);
      results.classList.add('show'); place();
      if (CARDS) hitEvent(input.value.trim(), items.filter(function(it){ return !it.h; }).length);
    }
    function rows(items){ return items.map(function(it){ if (it.h) return '<div class="ns-h">'+it.h+'</div>'; if (it.c) return '<a class="ns-c" href="'+it.u+'"><span class="ns-t">'+it.t+(it.s ? ' <small>'+it.s+'</small>' : '')+'</span>'+(it.pr ? '<b class="ns-p">'+it.pr+'<small>raw</small></b>' : it.rr ? '<b class="ns-p"><small>being re-read</small></b>' : PPX[it.u] ? '<b class="ns-p">'+ppx(it.u)+'</b>' : '')+'</a>'; var lv = LV && LV[it.u]; if (lv && lv.level != null) return lvRow(it, lv); return '<a href="'+it.u+'">'+it.t+(it.s ? ' <small>'+it.s+'</small>' : '')+'</a>'; }).join(''); }
    // card search (Sep 30 2026, Mo: search a card, land on its page with raw / PSA 9 / PSA 10 / TAG): /data/card-search.json
    // is loaded on first focus (~90 KB raw, ~20 KB gzip), never on page load. Every token must match; dearest card first.
    var CARDS = null, cardsP = null;
    // empty state → affiliate click (Oct 4 2026, Coverage Scout report, build E): a query that finds no page and no card opens
    // an EPN-tagged eBay search for the typed text (Pokémon TCG or Sports Trading Cards category, see missUrl; customid search-miss), and GA4 gets a
    // search_miss event once per query, 1.2 s after typing stops and only once the card list has loaded (no false misses).
    var EPN = 'mkcid=1&mkrid=711-53200-19255-0&siteid=0&mkevt=1&campid=5339155990&toolid=10001';
    // Night Crew Oct 6 (B45, desk ruling Oct 5): "pokemon " + the Pokémon TCG category (183454) only when the query names
    // Pokémon (or a Pokémon name like Charizard) or the page is a Pokémon page (path, or title/description names Pokémon and no sports product); otherwise the
    // plain query in Sports Trading Cards (212). "mahomes" no longer lands on a Pokémon search. Other params unchanged.
    var PK_RE = /pok[eé]mon|pikachu|charizard|gengar|mewtwo|lugia|umbreon|eevee|darkrai|greninja|prismatic evolutions|ascended heroes|\\btcg\\b/i, SP_RE = /bowman|topps|panini|baseball|football|basketball|soccer|rookie/i;
    function pkPage(){ var m = document.querySelector('meta[name="description"]'), t = document.title + ' ' + (m ? m.content : ''); return /pokemon/i.test(location.pathname) || (PK_RE.test(t) && !SP_RE.test(t)); }
    function missUrl(q){ var named = /pok[eé]mon/i.test(q), pk = named || PK_RE.test(q) || pkPage(), t = pk && !named ? 'pokemon ' + q : q; return 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(t.replace(/\\s+/g,' ').trim()).replace(/%20/g,'+').replace(/'/g,'%27').replace(/[!()*]/g, function(c){ return '%' + c.charCodeAt(0).toString(16).toUpperCase(); }) + '&_sacat=' + (pk ? '183454' : '212') + '&LH_BIN=1&' + EPN + '&customid=search-miss'; }
    function ga(ev, p){ try { if (typeof gtag === 'function') gtag('event', ev, Object.assign({ page: location.pathname }, p)); } catch (e) {} }
    var missT = null, missSent = {};
    function missEvent(q){ clearTimeout(missT); missT = setTimeout(function(){ var k = nk(q); if (!k || missSent[k] || nk(input.value) !== k) return; missSent[k] = 1; ga('search_miss', { query: q, search_term: q.slice(0, 80), location: 'header' }); }, 1200); }
    // Q-073 (Build Loop, Nov 28 2026; CoS L-6): search_hit once per settled query with at least one result, same 1.2 s debounce;
    // no typed text is sent, only where (header) and how many rows. Q-088 (CoS N-6): hit and miss also send search_term (80 chars max).
    var hitT = null, hitSent = {};
    function hitEvent(q, n){ clearTimeout(hitT); if (!n) return; hitT = setTimeout(function(){ var k = nk(q); if (!k || hitSent[k] || nk(input.value) !== k) return; hitSent[k] = 1; ga('search_hit', { location: 'header', results: n, search_term: q.slice(0, 80) }); }, 1200); }
    var SPAGE = {};   // card id → static /card-<slug> page (js/card-pages.json, Night Crew Oct 26)
    // Q-063 (Build Loop, Nov 27 2026; NC SRCH-PX): hand-built card page → [raw engine mark, date] as that page prints it (js/card-pages.json)
    var PPX = {};
    function ppx(u){ var x = PPX[u], md = x && String(x[1]); return x ? money(x[0]) + '<small>raw · ' + MON[+md.slice(5,7)-1] + ' ' + (+md.slice(8,10)) + '</small>' : ''; }
    // Q-062 (Build Loop, Nov 27 2026; NC SRCH-LVL): a set index row prints its level and weekly move, as the home search box does,
    // from /index-feed.json (the same marks as the home box; rebuilt by the nightly feed). Loaded on first focus with the card list.
    var LV = null, lvP = null, MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    function loadLv(){ if (lvP) return; lvP = fetch('/index-feed.json').then(function(r){ return r.json(); }).then(function(d){ var m = {}; ((d && d.indices) || []).forEach(function(x){ if (x && x.page) m[String(x.page).replace(/^https?:\\/\\/[^\\/]+/, '')] = x; }); LV = m; if (input.value.trim()) render(all(input.value)); }).catch(function(){}); }
    function lvRow(it, lv){ var nm = String(it.t).split(' — '), tk = nm.length > 1 ? nm[0] : '', name = nm.length > 1 ? nm.slice(1).join(' — ') : it.t, w = lv.change1w && lv.change1w.pct, md = String(lv.markDate || ''), dt = /^\\d{4}-\\d\\d-\\d\\d$/.test(md) ? MON[+md.slice(5,7)-1] + ' ' + (+md.slice(8,10)) : '';
      return '<a class="ns-c" href="'+it.u+'"><span class="ns-t">'+name+' <small>'+(tk ? tk + ' · ' : '')+'set index</small></span><b class="ns-p">'+Number(lv.level).toFixed(2)+'<small>'+(w != null && isFinite(w) ? (w > 0 ? '▲' : w < 0 ? '▼' : '') + Math.abs(w).toFixed(1) + '% wk' : '')+(dt ? (w != null ? ' · ' : '') + dt : '')+'</small></b></a>'; }
    function loadCards(){ loadLv(); if (cardsP) return cardsP; fetch('/js/card-pages.json').then(function(r){ return r.json(); }).then(function(m){ SPAGE = (m && m.static) || {}; ((m && m.pages) || []).forEach(function(r){ if (r[3] != null && r[4]) PPX[r[2]] = [r[3], r[4]]; }); if (input.value.trim()) render(all(input.value)); }).catch(function(){}); fetch('/data/search-aliases.json').then(function(r){ return r.json(); }).then(function(d){ ALIAS = (d && d.aliases) || {}; if (CARDS && input.value.trim()) render(all(input.value)); }).catch(function(){}); cardsP = fetch('/data/card-search.json').then(function(r){ return r.json(); }).then(function(d){ CARDS = (d.cards||[]).map(function(c){ return { id:c[0], t:c[1], s:c[2], p:c[3], h:c[4] === 1, n:nk(c[1]+' '+c[2]) }; }); }).catch(function(){ CARDS = []; }); return cardsP; }
    function money(n){ return n == null ? '' : '$'+Number(n).toLocaleString('en-US', n >= 100 ? {maximumFractionDigits:0} : {minimumFractionDigits:2, maximumFractionDigits:2}); }
    function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
    // Q-069 (Build Loop, Nov 27 2026; CoS L-1): collector nicknames (/data/search-aliases.json) lead with their priced card and guide
    // page ("moonbreon" found the guide but not the card); a priced card row ranks above an unpriced one.
    var ALIAS = {};
    function aliasOf(q){ q = nk(q); if (q.length < 4) return null; var tk = q.split(' '); for (var k in ALIAS){ if (k === q || k.indexOf(q) === 0 || tk.indexOf(k) > -1) return ALIAS[k]; } return null; }
    function cardRow(c){ return { c:1, u:SPAGE[c.id] || '/card?id='+c.id, t:esc(c.t), s:esc(c.s), pr:c.p == null ? '' : money(c.p), rr:c.p == null && c.h, id:c.id }; }
    function aliasCards(q){ var a = aliasOf(q); if (!a || !CARDS) return []; return (a.ids || []).map(function(id){ for (var i=0;i<CARDS.length;i++) if (CARDS[i].id === id) return CARDS[i]; return null; }).filter(function(c){ return c && c.p != null; }).map(cardRow); }
    function findCards(q){ q = nk(q); if (!CARDS || q.length < 2) return []; var tk = q.split(' ');
      return CARDS.filter(function(c){ if (c.p == null && !c.h) return false; /* Q-070: an unpriced card is not listed; Q-120 (CoS D-1): a held one (h) still is, as "being re-read" */ for (var i=0;i<tk.length;i++) if (c.n.indexOf(tk[i]) < 0) return false; return true; })
        .sort(function(a,b){ var na = a.p == null ? 1 : 0, nb = b.p == null ? 1 : 0, sa = nk(a.t).indexOf(tk[0]) === 0 ? 0 : 1, sb = nk(b.t).indexOf(tk[0]) === 0 ? 0 : 1; return na - nb || sa - sb || (b.p||0) - (a.p||0); }).slice(0,8)
        .map(cardRow); }
    // Q-082: the miss helpers, same rule as the home box (Q-081): a closest card matches its Pokémon's name (a whole, non-generic
    // title word) or at least two query words; the nearest set is the first set index whose name holds a query word.
    var GEN = { ex:1, gx:1, vmax:1, vstar:1, mega:1, dark:1, light:1, shining:1, radiant:1, team:1, rocket:1, prime:1, holo:1, full:1, art:1, star:1, delta:1, 'break':1, tag:1, promo:1, 'with':1, the:1, and:1, edition:1, '1st':1, base:1, set:1, card:1, cards:1, pokemon:1 };
    function loose(q){ var tk = nk(q).split(' ').filter(function(t){ return t.length >= 3; }); if (!tk.length || !CARDS) return [];
      return CARDS.filter(function(c){ return c.p != null; }).map(function(c){ var tw = ' '+nk(c.t)+' ', aw = ' '+c.n+' ', sc = 0, nm = 0;
          for (var i=0;i<tk.length;i++){ if (aw.indexOf(' '+tk[i]+' ') > -1) sc++; if (!GEN[tk[i]] && tw.indexOf(' '+tk[i]+' ') > -1) nm = 1; } return { c:c, sc:sc, nm:nm }; })
        .filter(function(x){ return x.nm || x.sc >= 2; }).sort(function(a,b){ return b.nm - a.nm || b.sc - a.sc || (SPAGE[a.c.id] ? 0 : 1) - (SPAGE[b.c.id] ? 0 : 1) || b.c.p - a.c.p; }).slice(0,3).map(function(x){ return cardRow(x.c); }); }
    function looseSet(q){ var tk = nk(q).split(' ').filter(function(t){ return t.length >= 3; }); for (var j=0;j<INDEX.length;j++){ var it = INDEX[j]; if (it.c || !/-index$/.test(it.u)) continue; for (var i=0;i<tk.length;i++) if ((' '+it.n).indexOf(' '+tk[i]) > -1) return it; } return null; }
    function find(q){ q = nk(q); if(!q) return []; var al = aliasOf(q), want = (al && al.pages) || []; return INDEX.filter(function(it){ return want.indexOf(it.u) > -1; }).concat(INDEX.filter(function(it){ return want.indexOf(it.u) < 0 && it.n.indexOf(q) > -1; })); }
    // B74: cards first (the baked card pages, then the card list, dearest first), pages after under one label
    // Q-026/T2-SRCH (Build Loop, Nov 26 2026): a query whose first word names a set ("prismatic") answers "is this set up or down?"
    // first: that set's index row leads, as on the home box and /search ("prismatic" had PRIS25 9th, under 8 card rows).
    function lead(q, hit){ var k = nk(q).split(' ')[0]; if (!k) return null; for (var i = 0; i < hit.length; i++){ var it = hit[i]; if (!it.c && /-index$|^\\/indices$/.test(it.u) && nk(it.t).split(' ').indexOf(k) > -1) return it; } return null; }
    function all(q){ var hit = find(q), ld = lead(q, hit), cp = hit.filter(function(it){ return it.c; }).sort(function(a,b){ return a.u.length - b.u.length; }).slice(0,3), pg = hit.filter(function(it){ return !it.c && it !== ld; }).slice(0,4), ac = aliasCards(q), cd = findCards(q).filter(function(x){ for (var i=0;i<ac.length;i++) if (ac[i].id === x.id) return false; return true; }), cards = ac.concat(cp, cd);
      var rest = !cards.length ? pg : pg.length ? cards.concat([{h:'Pages'}], pg) : cards;
      return ld ? [{h:'Set index'}, ld].concat(rest.length && !rest[0].h ? [{h: cards.length ? 'Cards' : 'Pages'}] : [], rest) : rest; }
    input.addEventListener('focus', loadCards);
    input.addEventListener('input', function(){ var v = input.value; render(all(v)); if (!CARDS) loadCards().then(function(){ if (input.value === v) render(all(v)); }); });
    input.addEventListener('keydown', function(e){
      var links = results.querySelectorAll('a:not([data-miss])'); /* Q-082: Enter never leaves the site on a miss (B106) */
      if (e.key === 'ArrowDown'){ e.preventDefault(); sel = Math.min(sel+1, links.length-1); }
      else if (e.key === 'ArrowUp'){ e.preventDefault(); sel = Math.max(sel-1, 0); }
      else if (e.key === 'Enter'){ var t = links[sel] || links[0]; if (t) location.href = t.getAttribute('href'); return; }
      else if (e.key === 'Escape'){ input.value=''; render([]); input.blur(); return; }
      else return;
      links.forEach(function(l,i){ l.classList.toggle('sel', i === sel); });
    });
    document.addEventListener('click', function(e){ if (!results.contains(e.target) && e.target !== input) results.classList.remove('show'); });
  }
  setup(document.getElementById('nav-search-input-d'), document.getElementById('nav-search-results-d'));
  setup(document.getElementById('nav-search-input-m'), document.getElementById('nav-search-results-m'));
  // active-page highlight
  var path = location.pathname.replace(/index\\.html$/,'').replace(/\\.html$/,'');
  if (path.length > 1 && path.charAt(path.length-1) === '/') path = path.slice(0,-1);
  document.querySelectorAll('.nav-links .nav-item > a, .mobile-nav a').forEach(function(a){
    var h = a.getAttribute('href'); if (!h || h.charAt(0) !== '/') return;
    var hn = h.replace(/\\.html$/,''); if (hn.length > 1 && hn.charAt(hn.length-1) === '/') hn = hn.slice(0,-1);
    if (hn === path){ a.classList.add('nav-active'); a.setAttribute('aria-current','page'); }
  });
  // watchlist count on the CTA (return-user program, Sep 25 2026): reads the Watchlist mirror, never writes it; demo rows never count (CoS weekly Dec 16)
  try {
    var st = JSON.parse(localStorage.getItem('sch_vault_v1') || 'null'), n = st && st.cards && !st.demo ? st.cards.length : 0;
    if (n > 0) document.querySelectorAll('a.nav-cta[href="/watchlist"], a.m-cta[href="/watchlist"]').forEach(function(a){ if (!a.querySelector('.nav-wl-n')) a.insertAdjacentHTML('beforeend', ' <span class="nav-wl-n" style="display:inline-block;min-width:18px;padding:0 5px;margin-left:6px;border-radius:9px;background:rgba(0,0,0,0.28);font-size:11px;line-height:18px;text-align:center;font-weight:800;">' + n + '</span>'); });
  } catch (e5) {}
})();
</script>`;
}

/* ---------- region detection ---------- */
// Return [startIdx, endIdx) covering the matching close of a <div>/<nav> opened at openIdx.
function matchTag(html, openIdx, tag) {
  const re = new RegExp(`<${tag}\\b|</${tag}>`, 'g');
  re.lastIndex = openIdx;
  let depth = 0, m;
  while ((m = re.exec(html))) {
    if (m[0][1] === '/') { depth--; if (depth === 0) return m.index + m[0].length; }
    else depth++;
  }
  return -1;
}

function findRawRegion(html) {
  const navStart = html.indexOf('<nav class="nav">');
  if (navStart === -1) return null;
  const drawerOpen = html.indexOf('<div class="mobile-nav"', navStart);
  if (drawerOpen === -1) return null;
  const drawerEnd = matchTag(html, drawerOpen, 'div');
  if (drawerEnd === -1) return null;
  return [navStart, drawerEnd];
}

// Remove the legacy "Mobile nav toggle" IIFE (anchored on its first statement so
// it never over-matches adjacent scripts). Leaves any shared <script> intact.
const LEGACY_RE = /(?:\/\*[^*]*?Mobile nav toggle[^*]*?\*\/\s*)?\(function\(\)\s*\{\s*var btn\s*=\s*document\.getElementById\((['"])hamburger\1\)[\s\S]*?\}\)\(\);[ \t]*\n?/;
function stripLegacy(s) {
  let removed = 0;
  while (LEGACY_RE.test(s)) { s = s.replace(LEGACY_RE, ''); removed++; }
  // Clean up a <script> shell that held only the now-removed toggle IIFE.
  s = s.replace(/[ \t]*<script>\s*<\/script>\n?/g, '');
  return { s, removed };
}

/* ---------- main ---------- */
const index = buildSearchIndex();
// js/card-pages.json (Night Crew Oct 26): card id → static /card-<slug> URL (the template's pages) for search and card links,
// plus the hand-built card pages (Bowman engine pages: /card-ethan-holliday …) as search rows, so the home search box finds
// the same cards the header search does. Rewritten on every build-nav run (after the page generators).
{
  const pagesOut = { _comment: 'Written by tools/build-nav.js — do not hand-edit. static: card id → URL; pages: [label, set line, URL, raw engine mark, mark date] of the hand-built card pages (mark and date only when the page prints one).', static: STATIC_PAGES, pages: index.filter((it) => it.c).map((it) => PAGE_MARK[it.u] ? [it.t, it.s || '', it.u, PAGE_MARK[it.u][0], PAGE_MARK[it.u][1]] : [it.t, it.s || '', it.u]) };
  // BET-20261117-1 (Night Crew Nov 18): /search (js/search-page.js) reads this same file. site: [label, URL] of every
  // non-card search row (set indices, guides, tools), so the page lists what the header search lists. asOf: card-file
  // ticker → the date of its last mark (data/cards/<tk>.json asOf, read only), printed beside each card's raw sold mark;
  // cardAsOf: a card marked on its own date (rawAsOf ≠ the file's) by id.
  pagesOut.site = index.filter((it) => !it.c).map((it) => [it.t, it.u]);
  pagesOut.asOf = {};
  try {
    for (const f of readdirSync(join(ROOT, 'data/cards')).filter((x) => /^[a-z0-9]+\.json$/.test(x)).sort()) {
      const d = JSON.parse(readFileSync(join(ROOT, 'data/cards', f), 'utf8'));
      if (d && d.asOf) pagesOut.asOf[f.replace(/\.json$/, '')] = d.asOf;
      for (const cd of (d && d.cards) || []) if (cd.raw != null && cd.rawAsOf && cd.rawAsOf !== d.asOf) (pagesOut.cardAsOf = pagesOut.cardAsOf || {})[cd.id] = cd.rawAsOf;
    }
  } catch (e) {}
  if (!CHECK_ONLY) writeFileSync(join(ROOT, 'js/card-pages.json'), JSON.stringify(pagesOut) + '\n');
}
const BLOCK = `${NAV_START}
${buildStyle()}
${buildDesktop()}

${buildMobile()}
${buildScript(index)}
${NAV_END}`;

const BLOCK_CARD = compactNav(BLOCK);
const files = readdirSync(ROOT).filter((f) => f.endsWith('.html') && !SKIP.has(f));
let changed = 0, skipped = 0, legacyStripped = 0;
const problems = [];

for (const f of files) {
  const path = join(ROOT, f);
  const orig = readFileSync(path, 'utf8');
  let head, tail;

  const sIdx = orig.indexOf(NAV_START);
  if (sIdx !== -1) {
    const eIdx = orig.indexOf(NAV_END, sIdx);
    if (eIdx === -1) { problems.push(`${f}: NAV:START without NAV:END`); skipped++; continue; }
    head = orig.slice(0, sIdx);
    tail = orig.slice(eIdx + NAV_END.length);
  } else {
    const region = findRawRegion(orig);
    if (!region) { problems.push(`${f}: no nav region found`); skipped++; continue; }
    head = orig.slice(0, region[0]);
    tail = orig.slice(region[1]);
  }

  // Strip legacy toggle from OUTSIDE the block only (head + tail), never the new block.
  const sh = stripLegacy(head); const st = stripLegacy(tail);
  legacyStripped += sh.removed + st.removed;
  // Q-098 (Build Loop, Dec 1 2026; IX-2, LEDGER O-140): the template's static card pages carry the compact menu
  // (hub links only, tools/lib/nav-compact.mjs); build-card-template.mjs bakes the same block.
  const out = sh.s + (isTemplateCardPage(orig) ? BLOCK_CARD : BLOCK) + st.s;

  if (out !== orig) {
    if (!CHECK_ONLY) writeFileSync(path, out);
    changed++;
  } else skipped++;
}

console.log(`build-nav: ${CHECK_ONLY ? '[check] ' : ''}${changed} written, ${skipped} unchanged/skipped, legacy toggle IIFEs removed: ${legacyStripped}`);
if (problems.length) { console.log('PROBLEMS:'); for (const p of problems) console.log('  - ' + p); process.exitCode = 1; }
