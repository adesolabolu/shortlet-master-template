/**
 * Pre-deploy verification for SHORTLET client sites (built from shortlet-master-template).
 * Usage:
 *   node verify-site.mjs            -> syntax, meta tags, apartments-data.js, every image/video exists or responds
 *   node verify-site.mjs --client   -> also: zero Lagos Haven leftovers, no placeholders, absolute og:image
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const isClient = process.argv.includes('--client');
let failed = false;
const pass = (m) => console.log(`PASS  ${m}`);
const warn = (m) => console.log(`WARN  ${m}`);
const fail = (m) => { console.error(`FAIL  ${m}`); failed = true; };

for (const f of ['server.js', 'assets/js/apartments-data.js', 'assets/js/shortlet.js']) {
  try { execSync(`node --check "${f}"`, { stdio: 'pipe' }); pass(`Syntax OK: ${f}`); }
  catch (e) { fail(`Syntax error in ${f}: ${e.stderr?.toString() || e.message}`); }
}
for (const f of ['metadata.json', 'package.json']) {
  try { JSON.parse(fs.readFileSync(f, 'utf8')); pass(`Valid JSON: ${f}`); }
  catch (e) { fail(`Invalid JSON in ${f}: ${e.message}`); }
}

const html = fs.readFileSync('index.html', 'utf8');
const aptData = fs.readFileSync('assets/js/apartments-data.js', 'utf8');
const attr = (tag, name) => (new RegExp(`\\s${name}="([^"]*)"`).exec(tag) || [])[1];

const title = (/<title>([^<]*)<\/title>/.exec(html) || [])[1]?.trim();
title ? pass(`<title>: ${title}`) : fail('Missing <title>');
const metas = {};
for (const tag of html.match(/<meta\b[^>]*>/g) || []) {
  const key = attr(tag, 'property') || attr(tag, 'name');
  if (key) metas[key] = attr(tag, 'content') || '';
}
for (const k of ['description', 'og:title', 'og:description', 'og:image', 'twitter:title', 'twitter:description', 'twitter:image']) {
  metas[k]?.trim() ? pass(`meta ${k} set`) : fail(`meta ${k} missing/empty`);
}

const refs = [];
for (const tag of html.match(/<img\b[^>]*>/g) || []) refs.push({ where: `img[${attr(tag, 'data-slot') || '?'}]`, url: attr(tag, 'src') });
for (const m of aptData.matchAll(/url:\s*['"]([^'"]+)['"]/g)) refs.push({ where: 'apartments-data.js', url: m[1] });
for (const k of ['og:image', 'twitter:image']) if (metas[k]) refs.push({ where: k, url: metas[k] });
for (const tag of html.match(/<link[^>]*rel="(icon|apple-touch-icon)"[^>]*>/g) || []) refs.push({ where: 'favicon', url: attr(tag, 'href') });

const remote = [];
for (const r of refs) {
  if (!r.url) { fail(`Empty src on ${r.where}`); continue; }
  if (r.url.startsWith('http')) { remote.push(r); continue; }
  if (r.url.startsWith('data:')) continue;
  fs.existsSync(path.resolve(r.url.split('?')[0]))
    ? pass(`Local asset ok (${r.where}): ${r.url}`)
    : fail(`Missing local asset (${r.where}): ${r.url}`);
}
const uniqRemote = [...new Map(remote.map((r) => [r.url, r])).values()];
for (let i = 0; i < uniqRemote.length; i += 6) {
  await Promise.all(uniqRemote.slice(i, i + 6).map(async (r) => {
    try {
      const res = await fetch(r.url, { method: 'HEAD' });
      res.ok ? pass(`Remote ok (${r.where}): ${r.url.slice(0, 80)}`) : fail(`Remote HTTP ${res.status} (${r.where}): ${r.url}`);
    } catch (e) { fail(`Remote unreachable (${r.where}): ${e.message}`); }
  }));
}

if (isClient) {
  const leftover = /lagos\s*haven|lagoshaven|8095552400|kadara/i;
  for (const f of ['index.html', 'assets/js/apartments-data.js', 'assets/js/shortlet.js', 'metadata.json', 'package.json']) {
    const hits = fs.readFileSync(f, 'utf8').match(new RegExp(leftover.source, 'gi'));
    hits?.length ? fail(`${hits.length} leftover template brand string(s) in ${f} (e.g. "${hits[0]}")`) : pass(`Clean of template brand: ${f}`);
  }
  (html + aptData).includes('assets/images/placeholders/') ? fail('Template placeholder images still used') : pass('No placeholder images left');
  /^https:\/\//.test(metas['og:image'] || '') ? pass('og:image is an absolute https URL') : fail('og:image must be an absolute https URL');
}

if (failed) { console.error('\nVerification FAILED.'); process.exit(1); }
console.log('\nAll verification checks PASSED.');
