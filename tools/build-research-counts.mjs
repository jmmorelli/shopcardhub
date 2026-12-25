#!/usr/bin/env node
// Q-225 (IX-25): each /research section's "N guides" count is the number of
// links in that section's rh-links lists, never typed. Usage:
//   node tools/build-research-counts.mjs          (write)
//   node tools/build-research-counts.mjs --check  (report only)
import fs from 'node:fs';
const file = new URL('../research.html', import.meta.url);
const check = process.argv.includes('--check');
let html = fs.readFileSync(file, 'utf8');
let changed = 0;
html = html.replace(/<section class="rh-card"[^>]*id="([^"]+)"[^>]*>[\s\S]*?<\/section>/g, (sec, id) => {
  const lists = sec.match(/<div class="rh-links">[\s\S]*?<\/div>/g) || [];
  const n = lists.reduce((s, l) => s + (l.match(/<a\s/g) || []).length, 0);
  return sec.replace(/<span class="rh-count">(\d+) ([^<]+)<\/span>/, (m, old, word) => {
    if (Number(old) !== n) { changed++; console.log(`${id}: ${old} -> ${n} ${word}`); }
    return `<span class="rh-count">${n} ${word}</span>`;
  });
});
if (!check && changed) fs.writeFileSync(file, html);
console.log(`${changed} count(s) ${check ? 'would change' : 'changed'}`);
