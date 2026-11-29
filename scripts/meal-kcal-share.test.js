/**
 * kcal per 100 g — the energy-density multiple (user 2026-11-29: "add a
 * weight to kcal ratio multiple for quick glance of foods and meals",
 * then "reverse the g/kcal order to kcal per 100 g and then i want horz
 * bars in the those cells in the column to show relative value between
 * rows").
 *
 * Definition: kcal ÷ grams × 100, one decimal, the same direction as a
 * shelf label (denser reads bigger). A missing or zero kcal leaves the cell
 * blank rather than printing 0 or ∞.
 *
 * The Foods table's kcal column already IS kcal per 100 g, so the ratio
 * lives there as a ranking bar instead of a second column repeating the
 * same number; the Meals table gains a real kcal/100 g column. Both bars
 * rank against the densest row on screen.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { kcalPer100g, Nutrition } from '../src/lib/nutrition.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('kcalPer100g: kcal against grams, one decimal', () => {
  assert.equal(kcalPer100g(100, 95), 95);
  assert.equal(kcalPer100g(100, 471), 471);
  assert.equal(kcalPer100g(150, 300), 200);
  assert.equal(kcalPer100g(333, 366.3), 110);
  assert.equal(kcalPer100g(6, 54), 900);
});

test('kcalPer100g: no kcal or no weight is null, never zero or Infinity', () => {
  assert.equal(kcalPer100g(100, 0), null);
  assert.equal(kcalPer100g(100, null), null);
  assert.equal(kcalPer100g(100, ''), null);
  assert.equal(kcalPer100g(0, 200), null);
  assert.equal(kcalPer100g(null, 200), null);
  assert.equal(kcalPer100g('nope', 200), null);
  assert.equal(kcalPer100g(100, 'nope'), null);
});

test('kcalPer100g is reachable from the Nutrition helper object', () => {
  assert.equal(typeof Nutrition.kcalPer100g, 'function');
  assert.equal(Nutrition.kcalPer100g(200, 600), 300);
});

test('Foods table: the kcal cell carries the ranking bar, no duplicate column', () => {
  const src = read('src/components/foods/FoodListTable.svelte');
  assert.doesNotMatch(src, /g_100kcal|kcal_ratio/, 'the duplicate ratio column must stay gone');
  assert.match(src, /\$: _maxKcal = sorted\.reduce/, 'bar scale missing');
  assert.match(src, /function kcalBar\(food\)/, 'bar helper missing');
  assert.match(src, /class="kcal-fill" style="width:\{kcalBar\(food\)\}%"/, 'cell fill missing');
  assert.match(src, /kcal-num">\{_energy\.value\.toLocaleString\(\)\}/, 'the existing kcal value must stay');
  assert.match(src, /td\.kcal-td \{ position: relative/, 'the fill must be the cell background');
  assert.match(src, /\.kcal-fill \{[^}]*top: 0; bottom: 0/, 'the fill must span the cell height');
});

test('Meals table: a sortable kcal/100 g column with its own bar', () => {
  const src = read('src/components/foods/MealListTable.svelte');
  assert.match(src, /key: 'kcal_100g', label: 'foods\.list\.kcal_100g'/, 'column missing');
  assert.match(src, /kcalPer100g\(r\.totalGrams \/ servings, r\.calories\)/, 'density must use per-serving grams');
  assert.match(src, /if \(key === 'kcal_100g'\) return kcalPer100gRow\(row\.r\) \?\? -1/, 'column is not sortable');
  assert.match(src, /\$: _maxDensity = rows\.reduce/, 'bar scale missing');
  assert.match(src, /class="kcal-fill" style="width:\{densityBar\(r\)\}%"/, 'cell fill missing');
  assert.match(src, /td\.kcal-td \{ position: relative/, 'the fill must be the cell background');
});

test('Meal editor: each row prints kcal/100 g and keeps the share bar', () => {
  const src = read('src/routes/MealEditor.svelte');
  assert.match(src, /function itemDensity\(item\)/, 'row density helper missing');
  assert.match(src, /kcalPer100g\(itemGrams\(item\), Nutrition\.calculate\(item\)\.calories\)/, 'row density must use its own kcal');
  assert.match(src, /kcal\/100 g`/, 'row label must be kcal per 100 g');
  assert.match(src, /function itemShare\(item\)/, 'share helper missing');
  assert.match(src, /ing-kcal-fill" style="width:\{_ingShare\}%"/, 'share bar missing');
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

test('i18n: the column label and bar title exist in English', () => {
  const en = JSON.parse(read('src/i18n/en.json')).foods.list;
  assert.equal(en.kcal_100g, 'kcal/100g');
  assert.ok(en.kcal_bar_hint, 'bar title missing');
  assert.equal(en.g_100kcal, undefined, 'the old direction must be gone');
});
