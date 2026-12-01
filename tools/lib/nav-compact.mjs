// nav-compact.mjs — the compact site menu on the static card pages (Q-098, Build Loop Dec 1 2026; Indexing Team IX-2,
// CoS ruling LEDGER O-140 Nov 29: "`/card-` pages get a compact menu of their own (same hub links, far fewer repeated words)").
// Input: the full generated NAV block (tools/build-nav.js). Output: the same block with every desktop dropdown panel removed
// and every phone-drawer accordion turned into one plain link to its hub page (the category's own href, e.g. /indices).
// Kept byte for byte: the style, the logo, both search boxes and their script (search index), the Tuesday Tape and
// Watchlist links, Home. Used by tools/build-nav.js (writes it on the template's static card pages) and by
// tools/build-card-template.mjs (bakes it when it rewrites those pages), so the two never fight.
// Pure string work on the generator's own output; throws if the shape it expects is missing (a nav.json change that moves
// the markup should fail loudly, not ship a half menu).

function balancedDivEnd(s, openIdx) {
  const re = /<div\b|<\/div>/g;
  re.lastIndex = openIdx;
  let depth = 0, m;
  while ((m = re.exec(s))) {
    depth += m[0] === "</div>" ? -1 : 1;
    if (depth === 0) return m.index + m[0].length;
  }
  return -1;
}

export function compactNav(block) {
  if (!/<!-- NAV:START -->/.test(block) || !/<!-- NAV:END -->/.test(block)) throw new Error("compactNav: not a NAV block");
  let out = block;
  // desktop: hub links stay, their dropdown panels go (aria-haspopup with them)
  const hubs = [];
  for (const m of out.matchAll(/<div class="nav-item">\s*<a href="([^"]+)" aria-haspopup="true">([^<]+)<\/a>/g)) hubs.push([m[1], m[2]]);
  if (!hubs.length) throw new Error("compactNav: no nav-item hub links found");
  let i;
  while ((i = out.indexOf('<div class="nav-dropdown')) !== -1) {
    const e = balancedDivEnd(out, i);
    if (e < 0) throw new Error("compactNav: unbalanced nav-dropdown");
    out = out.slice(0, i).replace(/\s+$/, "") + out.slice(e);
  }
  out = out.replace(/ aria-haspopup="true"/g, "");
  // phone drawer: each accordion group → one plain row linking its hub (same order as the desktop items)
  let g = 0;
  while ((i = out.indexOf('<div class="m-group">')) !== -1) {
    const e = balancedDivEnd(out, i);
    if (e < 0) throw new Error("compactNav: unbalanced m-group");
    const label = (out.slice(i, e).match(/<button class="m-group-btn"[^>]*>([^<]+)</) || [])[1];
    const hub = hubs[g++];
    if (!hub || !label || hub[1].trim() !== label.trim()) throw new Error(`compactNav: drawer group ${g} (${label}) does not match hub ${hub && hub[1]}`);
    out = out.slice(0, i) + `<a href="${hub[0]}" class="m-home">${hub[1]}</a>` + out.slice(e);
  }
  if (g !== hubs.length) throw new Error(`compactNav: ${hubs.length} hubs but ${g} drawer groups`);
  return out;
}

// the template's static card pages (tools/build-card-template.mjs writes this exact <main>); hand-built /card-* pages
// (tools/build-card-pages.mjs) keep the full menu
export const isTemplateCardPage = (html) => /<main class="cdp" id="cdp" aria-live="polite" data-card-id=/.test(html);
