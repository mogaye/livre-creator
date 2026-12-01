import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  EDITORIAL_FONTS,
  filterEditorialFonts,
  findFontOptionByFamily,
  getGoogleFontsStylesheetUrls,
} from '../src/core/themes/themes';

test('EDITORIAL_FONTS includes rich free Google Fonts across all 5 categories', () => {
  const googleFonts = EDITORIAL_FONTS.filter((f) => f.source === 'google');
  assert.ok(googleFonts.length >= 55, `Expected at least 55 Google Fonts, got ${googleFonts.length}`);

  for (const cat of ['serif', 'sans-serif', 'display', 'handwriting', 'monospace'] as const) {
    const inCat = googleFonts.filter((f) => f.category === cat);
    assert.ok(inCat.length >= 5, `Expected at least 5 Google Fonts in category ${cat}`);
  }

  const names = EDITORIAL_FONTS.map((f) => f.name.toLowerCase());
  assert.equal(new Set(names).size, names.length, 'Font names must be unique');
});

test('filterEditorialFonts filters by query and category accurately', () => {
  const all = filterEditorialFonts('');
  assert.equal(all.length, EDITORIAL_FONTS.length);

  const serifOnly = filterEditorialFonts('', 'serif');
  assert.ok(serifOnly.length > 10);
  assert.ok(serifOnly.every((f) => f.category === 'serif'));

  const loraMatch = filterEditorialFonts('lora');
  assert.equal(loraMatch.length, 1);
  assert.equal(loraMatch[0].name, 'Lora');

  const monoSearch = filterEditorialFonts('jetbrains', 'monospace');
  assert.equal(monoSearch.length, 1);
  assert.equal(monoSearch[0].name, 'JetBrains Mono');

  const mismatch = filterEditorialFonts('jetbrains', 'serif');
  assert.equal(mismatch.length, 0);
});

test('findFontOptionByFamily resolves exact cssFamily and fallback family names', () => {
  const lora = findFontOptionByFamily('"Lora", Georgia, serif');
  assert.equal(lora?.name, 'Lora');

  const caveat = findFontOptionByFamily('"Caveat"');
  assert.equal(caveat?.name, 'Caveat');

  assert.equal(findFontOptionByFamily(''), undefined);
});

test('every Google Font in EDITORIAL_FONTS is preloaded in index.html', () => {
  const urls = getGoogleFontsStylesheetUrls();
  assert.ok(urls.length >= 3, 'Should chunk Google Fonts URLs to keep query lengths manageable');

  const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
  const googleFonts = EDITORIAL_FONTS.filter((f) => f.source === 'google');
  for (const font of googleFonts) {
    assert.ok(font.googleFontParam, `Missing googleFontParam for ${font.name}`);
    assert.ok(
      html.includes(font.googleFontParam),
      `index.html is missing Google Font stylesheet parameter: ${font.googleFontParam}`
    );
  }
});
