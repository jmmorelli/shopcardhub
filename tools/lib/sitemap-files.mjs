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

export const SITEMAP_FILES = ["sitemap.xml", "sitemap-cards.xml"];
export const CARDS_FILE = "sitemap-cards.xml";
export const isCardLoc = (loc) => /^https?:\/\/[^/]+\/card-[^/?#]+\/?$/.test(String(loc).trim());

// Both files' text, concatenated (a missing file reads as ""). Callers regex <loc> out of it as they did from sitemap.xml.
export function sitemapText(root) {
  return SITEMAP_FILES.map((f) => { try { return fs.readFileSync(path.join(root, f), "utf8"); } catch { return ""; } }).join("\n");
}
