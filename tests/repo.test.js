'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function fileExistsNonEmpty(relPath) {
  const full = path.resolve(ROOT, relPath);
  if (!fs.existsSync(full)) return false;
  const stat = fs.statSync(full);
  return stat.isFile() && stat.size > 0;
}

test('every local script, stylesheet, and font referenced by index.html exists and is non-empty', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const refs = [];
  const attrRe = /(?:src|href)="([^"]+)"/g;
  let m;
  while ((m = attrRe.exec(html)) !== null) {
    const target = m[1];
    if (
      target.startsWith('http://') ||
      target.startsWith('https://') ||
      target.startsWith('data:') ||
      target.startsWith('#')
    ) {
      continue;
    }
    refs.push(target);
  }

  assert.ok(refs.length >= 7, 'Expected local assets in index.html');
  for (const ref of refs) {
    assert.ok(fileExistsNonEmpty(ref), `Missing or empty file referenced in index.html: ${ref}`);
  }
});

test('every local url() asset referenced by css/styles.css exists and is non-empty', () => {
  const cssPath = path.join(ROOT, 'css', 'styles.css');
  const css = fs.readFileSync(cssPath, 'utf8');
  const urlRe = /url\(['"]?([^'")]+)['"]?\)/g;
  let m;
  let count = 0;
  while ((m = urlRe.exec(css)) !== null) {
    const target = m[1];
    if (target.startsWith('http') || target.startsWith('data:')) continue;
    count++;
    const resolved = path.resolve(path.dirname(cssPath), target);
    assert.ok(fs.existsSync(resolved) && fs.statSync(resolved).size > 0, `Missing CSS asset: ${target}`);
  }
  assert.ok(count >= 1, 'Expected self-hosted font in css/styles.css');
});

test('every local image, asset, and relative link in README.md exists and is non-empty', () => {
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const targets = new Set();

  // HTML src="..." and href="..."
  const htmlRe = /(?:src|href)="([^"]+)"/g;
  let m;
  while ((m = htmlRe.exec(readme)) !== null) {
    targets.add(m[1]);
  }
  // Markdown [label](target)
  const mdRe = /\[[^\]]+\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  while ((m = mdRe.exec(readme)) !== null) {
    targets.add(m[1]);
  }

  let checkedLocal = 0;
  for (const raw of targets) {
    if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('mailto:') || raw.startsWith('#')) {
      continue;
    }
    const clean = raw.split('#')[0].split('?')[0];
    if (!clean) continue;
    checkedLocal++;
    assert.ok(fileExistsNonEmpty(clean), `Broken local README link or image: ${clean}`);
  }
  assert.ok(checkedLocal >= 8, `Expected at least 8 local README links/images, checked ${checkedLocal}`);
});

test('README.md links point to Jimmygodlight/KeepMore (no stale repo URLs)', () => {
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  assert.ok(
    !readme.includes('jimmygodlight.github.io/budget-runway-tracker'),
    'Found stale GitHub Pages URL pointing to budget-runway-tracker'
  );
  assert.ok(
    !readme.includes('github.com/Jimmygodlight/budget-runway-tracker'),
    'Found stale GitHub clone URL pointing to budget-runway-tracker'
  );
  assert.ok(
    !readme.includes('Jimmygodlight/VibeCode'),
    'Found stale GitHub URL pointing to VibeCode'
  );
  assert.ok(
    !readme.includes('jimmygodlight.github.io/VibeCode'),
    'Found stale GitHub Pages URL pointing to VibeCode'
  );
  assert.ok(
    readme.includes('https://jimmygodlight.github.io/KeepMore/'),
    'README should link to https://jimmygodlight.github.io/KeepMore/'
  );
  assert.ok(
    readme.includes('https://github.com/Jimmygodlight/KeepMore.git'),
    'README should include clone URL https://github.com/Jimmygodlight/KeepMore.git'
  );
});
