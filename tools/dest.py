# -*- coding: utf-8 -*-
# Destination strip: sends SEO pages (player / set / guide) to the two destinations — the Vault and Bowman Bangers.
# Idempotent (DEST:START/END markers). Run from the repo root: python3 dest.py [--dry]
#   --retext: rewrite only the tile words inside existing DEST blocks, in place (no move, no add, no CSS change).
#   Site Sweep 2026-12-18: the blocks were placed by later lanes (chart-first, Conversion Hunter), so a full re-run
#   would move them and re-add removed ones; use --retext for copy changes.
import io, os, re, sys, glob
DRY = '--dry' in sys.argv
RETEXT = '--retext' in sys.argv
# old tile words -> current words (applied inside DEST blocks only by --retext)
RETEXT_MAP = [
  (u'<span class="dt-k">Your Vault</span>', u'<span class="dt-k">Your watchlist</span>'),
  (u'>Open your Vault</span>', u'>Open your watchlist</span>'),
  (u'it lands in your free Vault with live prices and P/L. No account.', u'it lands in your free watchlist with live prices and its gain or loss. No account.'),
  (u'it lands in your free Vault with nightly prices and P/L. No account.', u'it lands in your free watchlist with live prices and its gain or loss. No account.'),
]
if RETEXT:
    n = 0
    for f in sorted(glob.glob('*.html')):
        s = io.open(f, encoding='utf-8').read()
        def fix(m):
            b = m.group(0)
            for a, c in RETEXT_MAP: b = b.replace(a, c)
            return b
        t = re.sub(r'<!-- DEST:START.*?<!-- DEST:END -->', fix, s, flags=re.S)
        if t != s:
            n += 1
            if not DRY: io.open(f, 'w', encoding='utf-8').write(t)
    print('retext:', n, 'pages', 'DRY' if DRY else '')
    sys.exit(0)
SKIP = {'index.html','watchlist.html','bowman-bangers.html','pitch-black-index.html','chaos-rising-index.html','ascended-heroes-index.html','set-index-preview.html','indices.html','prismatic-evolutions-index.html','destined-rivals-index.html','track-record.html','about.html','privacy.html','affiliate-disclosure.html',
        'card-dungeon.html','research.html','blog.html',
        # Conversion Hunter Patch 1 (ca386cb, Oct 30 2026): DEST strip removed on these five (0 dest_strip events / 28 d)
        'best-hobby-boxes-2026.html','cooper-flagg-rookie-cards.html','lamine-yamal-rookie-cards.html','erling-haaland-rookie-cards.html','cristiano-ronaldo-cards.html',
        # Conversion Hunter Patch 8 (Nov 15 2026): removed on the Chrome Updates basketball page (owned since Nov 9)
        'topps-chrome-updates-basketball.html'}
STRIP = u'''
<!-- DEST:START — destination strip (Aug 21, 2026). Vault + Bowman Bangers are the destinations; this page is the on-ramp. Managed by tools/dest.py -->
<style>
  .dest-strip { display:grid; grid-template-columns:1fr 1fr; gap:14px; max-width:1060px; margin:28px auto 0; padding:0 24px; }
  .dest-tile { display:flex; align-items:center; gap:14px; background:var(--bg2); border:1px solid var(--border2); border-left:3px solid var(--accent); padding:14px 18px; text-decoration:none !important; color:var(--text); transition:border-color .15s, background .15s; }
  .dest-tile:hover { background:var(--bg3); border-color:var(--accent); }
  .dest-tile .dt-ico { font-size:22px; line-height:1; flex-shrink:0; }
  .dest-tile .dt-k { font-family:var(--fm); font-size:10px; font-weight:700; letter-spacing:2px; text-transform:uppercase; color:var(--accent); }
  .dest-tile .dt-t { font-family:var(--fd); font-size:18px; font-weight:800; text-transform:uppercase; color:var(--text-head); line-height:1.1; margin-top:2px; }
  .dest-tile .dt-s { font-size:12px; color:var(--text-dim); margin-top:3px; line-height:1.4; }
  .dest-tile .dt-arrow { margin-left:auto; color:var(--accent); font-size:18px; flex-shrink:0; }
  .dest-tile.bangers { border-left-color:var(--gold, #f5c800); }
  .dest-tile.bangers .dt-k, .dest-tile.bangers .dt-arrow { color:var(--gold, #f5c800); }
  .container .dest-strip { padding:0; }
  @media (max-width:720px) { .dest-strip { grid-template-columns:1fr; gap:10px; padding:0 16px; } .dest-tile { padding:12px 14px; } .dest-tile .dt-t { font-size:16px; } }
</style>
<div class="dest-strip">
  <a class="dest-tile" href="/watchlist" onclick="if(typeof gtag==='function')gtag('event','dest_strip',{dest:'vault',page:location.pathname})">
    <span class="dt-ico">&#9733;</span>
    <span><span class="dt-k">Your watchlist</span><span class="dt-t" style="display:block;">Track any card on this page</span><span class="dt-s" style="display:block;">Tap &#9733; Track next to a card &mdash; it lands in your free watchlist with live prices and its gain or loss. No account.</span></span>
    <span class="dt-arrow">&rarr;</span>
  </a>
  <a class="dest-tile bangers" href="/bowman-bangers" onclick="if(typeof gtag==='function')gtag('event','dest_strip',{dest:'bangers',page:location.pathname})">
    <span class="dt-ico">&#9918;</span>
    <span><span class="dt-k">The Board</span><span class="dt-t" style="display:block;">2026 Bowman Bangers</span><span class="dt-s" style="display:block;">The prospect cards we&rsquo;d be glad to own a year from now &mdash; ranked by real sold prices, graded in public.</span></span>
    <span class="dt-arrow">&rarr;</span>
  </a>
</div>
<!-- DEST:END -->
'''
NOTRACK = u'Tap &#9733; Track next to a card &mdash; it lands in your free watchlist with live prices and its gain or loss. No account.'
NOTRACK_ALT = u'Your free watchlist with live prices. No account &mdash; your list stays on your device.'

# Pokémon pages: the second destination is the SET INDEX, not Bowman Bangers (Mo, Aug 24 2026 —
# Bangers is a baseball-niche destination; Pokémon pages route to their own set's live index).
POKE_INDEX = {
  'pitch-black-set-guide.html':  ('/pitch-black-index',    'PB26 &middot; Pitch Black Index',    '#a78bfa'),
  'chaos-rising.html':           ('/chaos-rising-index',   'CR26 &middot; Chaos Rising Index',   '#00e0c0'),
  'ascended-heroes.html':        ('/ascended-heroes-index','AH26 &middot; Ascended Heroes Index','#f5c800'),
  'prismatic-evolutions-guide.html': ('/prismatic-evolutions-index','PRIS25 &middot; Prismatic Evolutions Index','#e879f9'),
}
POKE_PAGES = set(POKE_INDEX) | {'pokemon-tcg-2026.html','pokemon-30th-anniversary-2026.html','prismatic-evolutions-guide.html'}
def poke_tile(f):
    href, label, col = POKE_INDEX.get(f, ('/pitch-black-index', 'Set Indices &middot; PB26 / CR26 / AH26', '#00ccf5'))
    return (u'<a class="dest-tile" style="border-left-color:%s;" href="%s" onclick="if(typeof gtag===\'function\')gtag(\'event\',\'dest_strip\',{dest:\'index\',page:location.pathname})">\n'
            u'    <span class="dt-ico">&#128200;</span>\n'
            u'    <span><span class="dt-k" style="color:%s;">Live Set Index</span><span class="dt-t" style="display:block;">%s</span><span class="dt-s" style="display:block;">The set as a ticker &mdash; price-weighted from real solds, re-marked weekly from a 100.00 base. No picks, just the tape.</span></span>\n'
            u'    <span class="dt-arrow" style="color:%s;">&rarr;</span>\n  </a>') % (col, href, col, label, col)

done = skipped = 0
for f in sorted(glob.glob('*.html')):
    if f in SKIP: skipped += 1; continue
    s = io.open(f, encoding='utf-8').read()
    if 'DEST:START' in s:
        s = re.sub(r'\n<!-- DEST:START.*?<!-- DEST:END -->\n', '\n', s, flags=re.S)
    m = re.search(r'<section class="hero"', s)
    if not m: print('no hero:', f); skipped += 1; continue
    j = s.find('</section>', m.end())
    if j < 0: print('no hero end:', f); skipped += 1; continue
    j += len('</section>')
    strip = STRIP
    if f in POKE_PAGES:
        strip = re.sub(r'<a class="dest-tile bangers".*?</a>', poke_tile(f), strip, flags=re.S)
    if 'sch-track-card' not in s and 'data-checklist' not in s:  # no Track buttons (static or checklist) — don't tell people to tap one
        strip = strip.replace(NOTRACK, NOTRACK_ALT).replace('Track any card on this page', 'Open your watchlist')
    s = s[:j] + strip + s[j:]
    if not DRY: io.open(f, 'w', encoding='utf-8').write(s)
    done += 1
print('strip added:', done, 'skipped:', skipped, 'DRY' if DRY else '')
