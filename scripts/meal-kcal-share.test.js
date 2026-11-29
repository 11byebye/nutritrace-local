/**
 * g/100kcal — the "weight to kcal ratio multiple" (user 2026-11-29:
 * "add a weight to kcal ratio multiple for quick glance of foods and meals",
 * "that weight to kcal ratio multiple showing on foods in meal, with some
 * visual bar to measure kcal impact per food", "a graphic of meal macro
 * breakdown inside meal edit view").
 *
 * Definition: 100 × grams ÷ kcal. Higher means more food per calorie, which
 * is the direction a fullness-per-calorie reading wants. One decimal; a
 * missing or zero kcal leaves the cell blank rather than printing 0 or ∞.
 *
 * The tables and the editor compute their helpers inside Svelte components,
 * so the wiring block below fails if a refactor drops the column, the bar
 * or the ring.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { gPer100kcal, Nutrition } from '../src/lib/nutrition.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('gPer100kcal: 100 g against kcal, one decimal', () => {
  assert.equal(gPer100kcal(100, 95), 105.3);
  assert.equal(gPer100kcal(100, 471), 21.2);
  assert.equal(gPer100kcal(150, 300), 50);
  assert.equal(gPer100kcal(333, 366.3), 90.9);
});

test('gPer100kcal: no kcal or no weight is null, never zero or Infinity', () => {
  assert.equal(gPer100kcal(100, 0), null);
  assert.equal(gPer100kcal(100, null), null);
  assert.equal(gPer100kcal(100, ''), null);
  assert.equal(gPer100kcal(0, 200), null);
  assert.equal(gPer100kcal(null, 200), null);
  assert.equal(gPer100kcal('nope', 200), null);
  assert.equal(gPer100kcal(100, 'nope'), null);
});

test('gPer100kcal is reachable from the Nutrition helper object', () => {
  assert.equal(typeof Nutrition.gPer100kcal, 'function');
  assert.equal(Nutrition.gPer100kcal(100, 200), 50);
});

test('Foods table: a sortable g/100kcal column on the 100 basis', () => {
  const src = read('src/components/foods/FoodListTable.svelte');
  assert.match(src, /key: 'kcal_ratio', label: 'foods\.list\.g_100kcal'/, 'column missing');
  assert.match(src, /gPer100kcal\(100, per100\(food, 'calories'\)\)/, 'ratio must use the per-100 kcal');
  assert.match(src, /if \(key === 'kcal_ratio'\) return kcalRatio\(food\) \?\? -1/, 'column is not sortable');
  assert.match(src, /col-kcal_ratio right">\{ratio1\(kcalRatio\(food\)\)\}/, 'cell missing');
});

test('Meals table: g/100kcal divides per-serving weight by per-serving kcal', () => {
  const src = read('src/components/foods/MealListTable.svelte');
  assert.match(src, /key: 'kcal_ratio', label: 'foods\.list\.g_100kcal'/, 'column missing');
  assert.match(src, /gPer100kcal\(r\.totalGrams \/ servings, r\.calories\)/, 'ratio must use per-serving grams');
  assert.match(src, /if \(key === 'kcal_ratio'\) return kcalRatio\(row\.r\) \?\? -1/, 'column is not sortable');
});

test('Meal editor: each row carries the multiple and a share bar', () => {
  const src = read('src/routes/MealEditor.svelte');
  assert.match(src, /function itemRatio\(item\)/, 'row ratio helper missing');
  assert.match(src, /gPer100kcal\(itemGrams\(item\), Nutrition\.calculate\(item\)\.calories\)/, 'row ratio must use its own kcal');
  assert.match(src, /function itemShare\(item\)/, 'share helper missing');
  assert.match(src, /ing-kcal-bar/, 'share bar missing');
  assert.match(src, /ing-kcal-fill" style="width:\{_ingShare\}%"/, 'bar width not driven by the share');
  assert.match(src, /unitToGrams\(item\?\.unit/, 'row grams must come from the unit table');
});

test('Meal editor: the macro ring is mounted in the nutrition card', () => {
  const src = read('src/routes/MealEditor.svelte');
  assert.match(src, /import MealMacroRing from '\.\.\/components\/foods\/MealMacroRing\.svelte'/, 'import missing');
  assert.match(src, /<MealMacroRing calories=\{totals\.calories \|\| 0\}/, 'ring not mounted with the meal totals');

  const ring = read('src/components/foods/MealMacroRing.svelte');
  assert.match(ring, /var\(--macro-protein\)/, 'protein shade must be the shared token');
  assert.match(ring, /var\(--macro-carbs\)/);
  assert.match(ring, /var\(--macro-fat\)/);
  assert.doesNotMatch(ring, /linear-gradient|conic-gradient/, 'solid shades only, never a gradient');
  assert.match(ring, /\$diaryMacroValues === 'percent'/, 'legend must follow the grams/percent setting');
});

test('i18n: the column label exists in English', () => {
  const en = JSON.parse(read('src/i18n/en.json'));
  assert.equal(en.foods.list.g_100kcal, 'g/100kcal');
  assert.ok(en.meal_editor.kcal_share_hint, 'share-bar title missing');
});
