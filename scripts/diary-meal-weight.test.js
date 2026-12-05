/**
 * Per-meal total weight in the diary (user 2026-12-05: "i want total weight
 * per meal in diary, in the line with kcal an p etc per meal").
 *
 * The footer line already carries P/C/F and kcal; the weight rides at the
 * end. It is the same amount the item rows print (portion x quantity),
 * converted to grams through UNIT_TO_G (ml as the app's 1:1 water blanket).
 * Opaque units (piece/slice/custom) are skipped, not guessed; a recipe that
 * was split into ingredients weighs its children; quick-calorie rows have
 * no weight.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { diaryItemsGrams } from '../src/lib/units.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('sums grams across items, quantity-aware, mass and volume', () => {
  assert.equal(diaryItemsGrams([
    { portion: 200, unit: 'g', quantity: 1 },
    { portion: 0.2, unit: 'kg', quantity: 1 },
    { portion: 150, unit: 'ml', quantity: 2 },
  ]), 700);
});

test('whole grams, and an empty or absent set is zero', () => {
  assert.equal(diaryItemsGrams([{ portion: 33.3, unit: 'g', quantity: 1 }]), 33);
  assert.equal(diaryItemsGrams([]), 0);
  assert.equal(diaryItemsGrams(null), 0);
});

test('split recipes weigh children; quick calories and opaque units are skipped', () => {
  assert.equal(diaryItemsGrams([{
    portion: 999, unit: 'g', quantity: 1,
    _splitItems: [
      { portion: 100, unit: 'g', quantity: 1 },
      { portion: 50, unit: 'ml', quantity: 2 },
    ],
  }]), 200);
  assert.equal(diaryItemsGrams([
    { type: 'quick_calories', nutrition: { calories: 250 } },
    { portion: 2, unit: 'piece', quantity: 1 },
    { portion: 100, unit: 'g', quantity: 1 },
  ]), 100);
});

test('the diary footer prints the meal weight beside kcal', () => {
  const d = read('src/routes/Diary.svelte');
  assert.match(d, /import \{[^}]*diaryItemsGrams[^}]*\} from '\.\.\/lib\/units\.js'/);
  assert.match(d, /grams: diaryItemsGrams\(items\)/);
  assert.match(d, /mt\.grams > 0/);
  assert.match(d, /\{mt\.grams\} g/);
  // The totals sheet reached from the footer shows it too.
  assert.match(d, /_mealTotalsGrams = _mealTotalsItems\.length/);
  assert.match(d, /_mealTotalsGrams > 0\} · \{_mealTotalsGrams\} g/);
});
