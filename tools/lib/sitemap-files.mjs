// tools/lib/sitemap-files.mjs — the site's sitemap is two files (IX-1, CoS indexing ruling 1, Nov 28 2026).
//
// sitemap.xml        every listed URL that is not a /card- page (the core site Google is shown first; robots.txt names it)
// sitemap-cards.xml  the /card- pages (same <url> rows, same lastmod rule; tools/sitemap-lastmod.mjs keeps the split)
//
// Every URL stays in one of the two files: nothing is removed, redirected or noindexed. Tools that ask "is this page
// listed?" read BOTH through sitemapText(), so a card page in sitemap-cards.xml still counts as listed (index,follow,
// linked from its index row, IndexNow ping).
import fs from "node:fs";
import path from "node:path";

// Dec 30 2026 (CoS; ruling claude/cos/RULING-2026-12-29-hobby-first.md, cut list E and build order 1): the /card- pages
// are OUT of search. CARDS_IN_SEARCH = false means four things that move together:
//   tools/build-card-template.mjs  every static card page carries robots noindex,follow (pages stay up)
//   tools/sitemap-lastmod.mjs      drops /card- rows from both files; sitemap-cards.xml stays as an empty urlset
//   robots.txt                     names sitemap.xml only
//   tools/site-auditor/audit-site  FAILs a /card- URL in a sitemap or a generated card page without noindex
// Set pages, the lookup and sibling blocks still link the static pages: linkablePaths() below is "may I link this URL",
// which used to be "is it in a sitemap". Flip this one constant to put the pages back.
export const CARDS_IN_SEARCH = false;

export const SITEMAP_FILES = ["sitemap.xml", "sitemap-cards.xml"];
export const CARDS_FILE = "sitemap-cards.xml";
export const isCardLoc = (loc) => /^https?:\/\/[^/]+\/card-[^/?#]+\/?$/.test(String(loc).trim());

// Both files' text, concatenated (a missing file reads as ""). Callers regex <loc> out of it as they did from sitemap.xml.
export function sitemapText(root) {
  return SITEMAP_FILES.map((f) => { try { return fs.readFileSync(path.join(root, f), "utf8"); } catch { return ""; } }).join("\n");
}

// Paths a generator may link to: every sitemap URL, plus (while the card pages are out of search) every static card
// page on file in js/card-pages.json (tools/build-nav.js writes it from the pages on disk).
export function linkablePaths(root) {
  const set = new Set([...sitemapText(root).matchAll(/<loc>https:\/\/www\.shopcardhub\.com(\/[^<]*)<\/loc>/g)].map((m) => m[1]));
  if (!CARDS_IN_SEARCH) {
    try { for (const u of Object.values(JSON.parse(fs.readFileSync(path.join(root, "js/card-pages.json"), "utf8")).static || {})) set.add(u); } catch { /* no map: sitemap only */ }
  }
  return set;
}

// A /card- URL whose file is one of the template's static card pages (tools/build-card-template.mjs writes <main class="cdp" …
// data-card-id=…>). Hand-built pages that happen to start with card- (the October market report, the Bowman prospect
// pages) are not card pages for the out-of-search rule: they keep their own robots tag and stay listed.
export function isTemplateCardLoc(root, loc) {
  if (!isCardLoc(loc)) return false;
  try { return /<main class="cdp" id="cdp" aria-live="polite" data-card-id=/.test(fs.readFileSync(path.join(root, new URL(loc).pathname.replace(/^\/|\/$/g, "") + ".html"), "utf8")); } catch { return false; }
}
