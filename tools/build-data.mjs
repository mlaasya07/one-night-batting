#!/usr/bin/env node
/*
  Rebuilds data.js from the folders in this repository.

    node tools/build-data.mjs                 # run from the repo root (or anywhere)
    node tools/build-data.mjs <folder>        # build for another folder (testing)
    node tools/build-data.mjs --check         # verify data.js without changing it

  What it does
    - lists every PDF / PPT(X) / DOC(X) / TXT / MD / image / ZIP under the collection folders
    - skips .html pages (except in Keys/), placeholder first.txt / first.md, hidden folders, root files,
      and anything listed under "exclude" in catalogue.json
    - card titles and subjects come from catalogue.json ("entries", then "subjects" per folder);
      new files fall back to a name made from the file name
    - marks a file "githubOnly" (no in-browser preview, download from GitHub) when it is larger than
      "githubOnlyOverMB" or its path contains one of the "forceGithubOnly" strings
    - records each file's size
    - prints a size report so you can see which files are big
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const requestedRoot = args.find(arg => arg !== '--check');
const ROOT = requestedRoot
  ? path.resolve(requestedRoot)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalogue.json'), 'utf8'));

const INCLUDE = new Set(['pdf','ppt','pptx','doc','docx','xls','xlsx','txt','md','jpg','jpeg','png','gif','webp','svg','zip']);
const TEXT_EXTENSIONS = new Set(['txt', 'md', 'html']);
const SKIP_FILES = new Set(['first.txt', 'first.md']);
const SKIP_DIRS = new Set(['node_modules']);
const exclude = (cfg.exclude || []).map(p => p.replace(/\/+$/, ''));
const categories = cfg.categories || [];
const limitBytes = (cfg.githubOnlyOverMB ?? 10) * 1024 * 1024;
const force = (cfg.forceGithubOnly || []).map(s => s.toLowerCase());
const entries = cfg.entries || {};
const folderSubjects = cfg.subjects || {};

// ---------- walk ----------
const files = [];
const unknownCategories = [];
const compareText = (a, b) => a < b ? -1 : a > b ? 1 : 0;
(function walk(dir, rel) {
  const items = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => compareText(a.name, b.name));
  for (const it of items) {
    if (it.name.startsWith('.')) continue;
    const r = rel ? `${rel}/${it.name}` : it.name;
    if (it.isDirectory()) {
      if (SKIP_DIRS.has(it.name)) continue;
      if (!rel && !categories.includes(it.name)) {
        // top-level folder that is not a collection (tools, .github, etc.)
        if (['tools'].includes(it.name)) continue;
        unknownCategories.push(it.name);
        console.warn(`! Unknown top-level folder "${it.name}" – add it to "categories" in catalogue.json and to CATEGORIES in index.html to show it.`);
      }
      if (exclude.includes(r)) continue;
      walk(path.join(dir, it.name), r);
    } else if (it.isFile() && rel) {            // files in the repo root are never listed
      const ext = path.extname(it.name).slice(1).toLowerCase();
      const isKey = r.startsWith('Keys/') && ext === 'html';
      if ((!INCLUDE.has(ext) && !isKey) || SKIP_FILES.has(it.name.toLowerCase())) continue;      files.push(r);
    }
  }
})(ROOT, '');

// ---------- helpers ----------
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const humanize = s => s.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/\s*\(\d+\)$/, '').replace(/\s+/g, ' ').trim();
const natural = (a, b) => {
  const left = a.match(/\d+|\D+/g) || [];
  const right = b.match(/\d+|\D+/g) || [];
  const length = Math.min(left.length, right.length);
  for (let i = 0; i < length; i++) {
    const leftPart = left[i];
    const rightPart = right[i];
    const leftIsNumber = /^\d+$/.test(leftPart);
    const rightIsNumber = /^\d+$/.test(rightPart);
    let order;
    if (leftIsNumber && rightIsNumber) {
      const leftNumber = leftPart.replace(/^0+(?=\d)/, '');
      const rightNumber = rightPart.replace(/^0+(?=\d)/, '');
      order = leftNumber.length - rightNumber.length || compareText(leftNumber, rightNumber);
    } else {
      order = compareText(leftPart.toLowerCase(), rightPart.toLowerCase());
    }
    if (order) return order;
  }
  return left.length - right.length || compareText(a, b);
};
const mb = n => (n / 1024 / 1024).toFixed(1) + ' MB';

// ---------- build entries ----------
const usedIds = new Set();
const guessed = [];
const docs = files.map(rel => {
  const full = path.join(ROOT, rel);
  const st = fs.statSync(full);
  const ext = path.extname(rel).slice(1).toLowerCase();
  const size = TEXT_EXTENSIONS.has(ext)
    ? Buffer.byteLength(fs.readFileSync(full, 'utf8').replace(/\r\n/g, '\n'))
    : st.size;
  const ov = entries[rel] || {};
  const dir = path.posix.dirname(rel);
  const base = path.posix.basename(rel);
  let subject = ov.subject ?? folderSubjects[dir];
  if (!subject) { subject = humanize(path.posix.basename(dir)); guessed.push(rel); }
  let id = slug(rel), n = 2;
  while (usedIds.has(id)) id = `${slug(rel)}-${n++}`;
  usedIds.add(id);
  const lower = rel.toLowerCase();
  const githubOnly = ov.githubOnly ?? (size > limitBytes || force.some(f => lower.includes(f)));
  const d = { id, name: ov.name ?? humanize(base), subject, category: rel.split('/')[0], path: rel, size };
  if (githubOnly) d.githubOnly = true;
  if (ov.group) d.group = ov.group;
  return d;
});

const catRank = c => { const i = categories.indexOf(c); return i < 0 ? 99 : i; };
docs.sort((a, b) => catRank(a.category) - catRank(b.category) || natural(a.path, b.path));

// ---------- write data.js ----------
const q = JSON.stringify;
let out = `/*
  ARCHIVE CATALOGUE  –  GENERATED FILE, DO NOT EDIT BY HAND

  Rebuilt from the folders by tools/build-data.mjs and checked on every pull request.
  To change a card title, a subject label or to force a download-only file, edit catalogue.json.

  Fields
    id        unique, URL-safe key
    name      title shown on the card
    subject   subject label (searchable)
    category  collection id in index.html: ${categories.join(' | ')}
    path      path relative to this folder, using forward slashes
    size      file size in bytes
    githubOnly: true  -> no preview; the card links to download the file from GitHub
    group     optional: force the file into a group on the subject page
*/

window.ARCHIVE_CONFIG = {
  githubRepo: ${q(cfg.githubRepo || '')},
  branch: ${q(cfg.branch || 'main')}
};

window.ARCHIVE_DOCUMENTS = [
`;
let last = '';
docs.forEach((d, i) => {
  const key = `${d.category} · ${d.subject}`;
  if (key !== last) { out += `${i ? '\n' : ''}  // ── ${key} ${'─'.repeat(Math.max(4, 60 - key.length))}\n`; last = key; }
  const lines = [`id: ${q(d.id)}`, `name: ${q(d.name)}`, `subject: ${q(d.subject)}`, `category: ${q(d.category)}`, `path: ${q(d.path)}`, `size: ${d.size}`];
  if (d.githubOnly) lines.push('githubOnly: true');
  if (d.group) lines.push(`group: ${q(d.group)}`);
  out += `  {\n${lines.map(l => '    ' + l).join(',\n')}\n  }${i < docs.length - 1 ? ',' : ''}\n`;
});
out += '];\n';
const dataPath = path.join(ROOT, 'data.js');
if (checkOnly) {
  const validationErrors = [];
  const currentData = fs.existsSync(dataPath)
    ? fs.readFileSync(dataPath, 'utf8').replace(/\r\n/g, '\n')
    : null;
  if (currentData !== out) {
    const currentLines = currentData === null ? [] : currentData.split('\n');
    const generatedLines = out.split('\n');
    let firstMismatch = generatedLines.findIndex((line, index) => line !== currentLines[index]);
    if (firstMismatch < 0 && currentLines.length !== generatedLines.length) {
      firstMismatch = Math.min(currentLines.length, generatedLines.length);
    }
    const lineNumber = firstMismatch + 1;
    validationErrors.push(
      `data.js is out of date. Run "node tools/build-data.mjs" and commit the regenerated file.` +
      (firstMismatch >= 0
        ? ` First mismatch at line ${lineNumber}: committed ${JSON.stringify(currentLines[firstMismatch] ?? '<end of file>')}; generated ${JSON.stringify(generatedLines[firstMismatch] ?? '<end of file>')}.`
        : '')
    );
  } else {
    console.log('data.js is up to date.');
  }

  if (guessed.length) {
    const folders = [...new Set(guessed.map(p => path.posix.dirname(p)))];
    validationErrors.push(`Add subject labels for these folders under "subjects" in catalogue.json:\n  ${folders.join('\n  ')}`);
  }
  if (unknownCategories.length) {
    validationErrors.push(`Add these collection folders to "categories" in catalogue.json and CATEGORIES in index.html:\n  ${unknownCategories.join('\n  ')}`);
  }

  const indexPath = path.join(ROOT, 'index.html');
  if (!fs.existsSync(indexPath)) {
    validationErrors.push('index.html is missing; cannot verify collection categories.');
  } else {
    const index = fs.readFileSync(indexPath, 'utf8');
    const block = index.match(/const CATEGORIES\s*=\s*\[([\s\S]*?)\n\s*\];/);
    if (!block) {
      validationErrors.push('Could not find the CATEGORIES list in index.html.');
    } else {
      const pageCategories = [...block[1].matchAll(/\bid\s*:\s*["']([^"']+)["']/g)].map(match => match[1]);
      const missingFromPage = categories.filter(category => !pageCategories.includes(category));
      const missingFromConfig = pageCategories.filter(category => !categories.includes(category));
      if (missingFromPage.length || missingFromConfig.length) {
        validationErrors.push([
          missingFromPage.length && `Add to index.html CATEGORIES: ${missingFromPage.join(', ')}`,
          missingFromConfig.length && `Add to catalogue.json categories: ${missingFromConfig.join(', ')}`
        ].filter(Boolean).join('\n'));
      }
    }
  }

  if (validationErrors.length) {
    console.error(`\nCatalogue check failed:\n- ${validationErrors.join('\n- ')}`);
    process.exitCode = 1;
  }
} else {
  fs.writeFileSync(dataPath, out);
}

// ---------- report ----------
console.log(`data.js: ${docs.length} documents`);
const big = docs.filter(d => d.githubOnly);
console.log(`\nDownload-only (githubOnly): ${big.length}`);
big.forEach(d => console.log(`  ${mb(d.size).padStart(9)}  ${d.path}`));
console.log('\nLargest files:');
[...docs].sort((a, b) => b.size - a.size).slice(0, 12).forEach(d => console.log(`  ${mb(d.size).padStart(9)}  ${d.githubOnly ? '[github] ' : ''}${d.path}`));
const stale = Object.keys(entries).filter(p => !files.includes(p));
if (stale.length) console.log(`\n! ${stale.length} entries in catalogue.json have no file any more (safe to delete):\n  ${stale.slice(0, 10).join('\n  ')}${stale.length > 10 ? '\n  …' : ''}`);
if (guessed.length) console.log(`\n! ${guessed.length} file(s) in a folder with no subject label – add the folder under "subjects" in catalogue.json:\n  ${[...new Set(guessed.map(p => path.posix.dirname(p)))].join('\n  ')}`);