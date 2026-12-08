// provenance-pages.mjs — Q-156 (Build Loop, Dec 8 2026; BET-20261207-1, LEDGER O-182).
//
// The AI landers (top of aiLanding28 in price-data data/ga4-latest.json, generated 2026-12-07T22:13Z, less "(not set)"
// and AI-Search's 12 registry pages in data/aisearch.json) and where each one's provenance line goes. Every date is
// read from the page itself: the data-prices-updated stamp the page already prints (and, where a page mixes reads,
// the other dates in that stamp's own text). Nothing here is a figure; no date is typed.
//   stamp : regex whose group 1 is the page's newest read (YYYY-MM-DD), from its data-prices-updated attribute
//   alsoText : optional regex on the page; every "Mon D, YYYY" in its group 1 other than the newest read is an older read
//   after : the line goes right after the first match of this regex (searched from `from` when given)
//   perRow : the page prints the sale count and dates on each row (so the line points there and types no n)
//   bet : the live bet on the page, named for Measurement
export const PROV_PAGES = [
  { page: "mcdonalds-pokemon-cards-2026", stamp: /<section id="checklist" data-prices-updated="(\d{4}-\d{2}-\d{2})"/,
    from: /<section id="checklist"/, after: /<\/table>\s*<\/div>\n/, perRow: "row", bet: "BET-20261126-1 (AI strip)" },
  { page: "pokemon-booster-box-prices", stamp: /<span data-prices-updated="(\d{4}-\d{2}-\d{2})">Sold prices read/,
    after: /<!-- SEALED:END -->\n/, perRow: "row", bet: "BET-20261126-1 (AI strip); BET-20261205-1 (box page)" },
  { page: "pokemon-30th-celebration-binder-collection", stamp: /<section id="inside" data-prices-updated="(\d{4}-\d{2}-\d{2})"/,
    from: /<section id="inside"/, after: /<\/table>\s*<\/div>\n/, perRow: "row" },
  { page: "pokemon-delta-reign-2026", stamp: /<span data-prices-updated="(\d{4}-\d{2}-\d{2})">&#9679; Sold prices read/,
    from: /<section id="first-sold"/, after: /<\/table>\s*<\/div>\n/, perRow: "row", bet: "BET-20261126-1 (AI strip)" },
  { page: "pokemon-black-friday-2026", stamp: /<span data-prices-updated="(\d{4}-\d{2}-\d{2})">Updated/,
    after: /<!-- BF:END -->\n/, perRow: "row" },
  { page: "moonbreon-worth", stamp: /<span data-prices-updated="(\d{4}-\d{2}-\d{2})">/,
    alsoText: /<span data-prices-updated="\d{4}-\d{2}-\d{2}">([^<]*)<\/span>/,
    from: /<h2>Moonbreon and every card/, after: /<\/table>\s*<\/div>\n/, perRow: "cell" },
  { page: "pokemon-card-gift-guide-2026", stamp: /<span data-prices-updated="(\d{4}-\d{2}-\d{2})">Sold prices read/,
    alsoText: /<span data-prices-updated="\d{4}-\d{2}-\d{2}">Sold prices read ([^<]*)<\/span>/,
    after: /<!-- GIFT:END -->\n/, perRow: "row" },
];

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const fmtDay = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${MON[m - 1]} ${d}, ${y}`; };

// The page's reads: { newest: "YYYY-MM-DD", older: ["Mon D, YYYY", ...] } or null when the stamp is missing.
export function pageReads(cfg, html) {
  const m = html.match(cfg.stamp);
  if (!m) return null;
  const newest = m[1];
  const older = [];
  if (cfg.alsoText) {
    const t = (html.match(cfg.alsoText) || [])[1] || "";
    // "Mon D, YYYY" dates, and "Mon D–Mon D, YYYY" ranges (the earlier end takes the range's year)
    const yr = (t.match(/\b(20\d\d)\b/) || [])[1];
    for (const x of t.matchAll(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{1,2})(?:, (20\d\d))?/g)) {
      const s = `${x[1]} ${Number(x[2])}, ${x[3] || yr}`;
      if (s !== fmtDay(newest) && !older.includes(s)) older.push(s);
    }
  }
  return { newest, older };
}
