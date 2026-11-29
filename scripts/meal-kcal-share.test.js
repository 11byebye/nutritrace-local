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

test('Foods table: every number column carries its own ranking bar', () => {
  const src = read('src/components/foods/FoodListTable.svelte');
  assert.doesNotMatch(src, /g_100kcal|kcal_ratio/, 'the duplicate ratio column must stay gone');
  assert.match(src, /function columnMax\(key\)/, 'per-column scale missing');
  assert.match(src, /\$: _maxKcal = columnMax\('calories'\)/, 'kcal scale missing');
  assert.match(src, /\$: _maxPro  = columnMax\('proteins'\)/, 'protein scale missing');
  assert.match(src, /\$: _maxCarb = columnMax\('carbohydrates'\)/, 'carb scale missing');
  assert.match(src, /\$: _maxFat  = columnMax\('fat'\)/, 'fat scale missing');
  assert.match(src, /width:\{barPct\(_kcal, _maxKcal\)\}%;--bar-color:var\(--macro-calories\)/, 'kcal fill missing');
  assert.match(src, /width:\{barPct\(_pro, _maxPro\)\}%;--bar-color:var\(--macro-protein\)/, 'protein fill missing');
  assert.match(src, /width:\{barPct\(_carb, _maxCarb\)\}%;--bar-color:var\(--macro-carbs\)/, 'carb fill missing');
  assert.match(src, /width:\{barPct\(_fat, _maxFat\)\}%;--bar-color:var\(--macro-fat\)/, 'fat fill missing');
  assert.match(src, /td\.bar-td \{ position: relative/, 'the fill must be the cell background');
  assert.match(src, /\.bar-fill \{[^}]*top: 0; bottom: 0; left: 0/, 'bars must align left and build right');
});

test('Meals table: kcal/100 g sits right after the name, with its bars', () => {
  const src = read('src/components/foods/MealListTable.svelte');
  assert.match(src, /key: 'kcal_100g', label: 'foods\.list\.kcal_100g'/, 'column missing');
  const cols = src.slice(src.indexOf('const COLUMNS'), src.indexOf('];', src.indexOf('const COLUMNS')));
  assert.ok(cols.indexOf("'kcal_100g'") < cols.indexOf("'weight'"), 'density column must follow the name');
  assert.match(src, /kcalPer100g\(r\.totalGrams \/ servings, r\.calories\)/, 'density must use per-serving grams');
  assert.match(src, /if \(key === 'kcal_100g'\) return kcalPer100gRow\(row\.r\) \?\? -1/, 'column is not sortable');
  assert.match(src, /\$: _maxDensity = columnMax\('kcal_100g'\)/, 'density scale missing');
  assert.match(src, /width:\{barPct\(kcalPer100gRow\(r\), _maxDensity\)\}%;--bar-color:var\(--macro-calories\)/, 'density fill missing');
  assert.match(src, /width:\{barPct\(r\.proteins, _maxPro\)\}%;--bar-color:var\(--macro-protein\)/, 'protein fill missing');
  assert.match(src, /width:\{barPct\(r\.carbohydrates, _maxCarb\)\}%;--bar-color:var\(--macro-carbs\)/, 'carb fill missing');
  assert.match(src, /width:\{barPct\(r\.fat, _maxFat\)\}%;--bar-color:var\(--macro-fat\)/, 'fat fill missing');
  assert.match(src, /td\.bar-td \{ position: relative/, 'the fill must be the cell background');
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
