/**
 * Energy display rules (user 2026-11-20):
 *   - never decimals on kcal values;
 *   - Statistics kcal-per-day values, and every meal or day total in the
 *     Diary, land on the nearest 10 kcal (single foods keep their integer);
 *   - the Foods tab floors protein/carbs/fat to whole grams, and its
 *     SEK/100 g and protein-per-SEK columns carry one decimal.
 *
 * The formatting helpers live inside Svelte components, so the second block
 * is a wiring guard: it fails if a refactor drops the rule from the source.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { Nutrition } from '../src/lib/nutrition.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('roundKcal10 lands on the nearest 10 and never yields a decimal', () => {
  assert.equal(Nutrition.roundKcal10(2137.4), 2140);
  assert.equal(Nutrition.roundKcal10(2134.9), 2130);
  assert.equal(Nutrition.roundKcal10(2135), 2140);
  assert.equal(Nutrition.roundKcal10(9), 10);
  assert.equal(Nutrition.roundKcal10(4), 0);
  assert.equal(Nutrition.roundKcal10(0), 0);
  assert.equal(Nutrition.roundKcal10('1250'), 1250);
  assert.equal(Nutrition.roundKcal10(null), 0);
});

test('Statistics rounds kcal values and shows the goal beside Max', () => {
  const src = read('src/routes/Statistics.svelte');
  assert.match(src, /function statRound\(/, 'statRound helper missing');
  assert.match(src, /val = statRound\(metric, raw\)/, 'per-day value not rounded');
  assert.match(src, /avg:\s+statRound\(metric/, 'summary average not rounded');
  assert.match(src, /max:\s+statRound\(metric/, 'summary max not rounded');
  assert.match(src, /statistics_page\.summary\.goal/, 'no goal cell in the summary');
  assert.ok(
    src.indexOf("statistics_page.summary.goal") > src.indexOf('summary.max.toLocaleString()') ||
    src.indexOf("'statistics_page.summary.goal'") > src.indexOf('summary.max.toLocaleString()'),
    'goal cell must follow the MAX cell'
  );
});

test('diaryDayKcal sums the printed meal rows (2026-12-10)', () => {
  // The Dec 9 real case: raw 320 / 1003.75 / 94 → printed 320 / 1000 / 90.
  const items = [
    { meal: 0, quantity: 1, nutrition: { calories: 320 } },
    { meal: 2, quantity: 1, nutrition: { calories: 1003.75 } },
    { meal: 3, quantity: 1, nutrition: { calories: 94 } },
  ];
  assert.equal(Nutrition.diaryDayKcal(items), 1410);
  // Header and footer share roundMealKcal, so a meal never prints two values.
  assert.equal(Nutrition.roundMealKcal([items[1]]), 1000);
  // No meal field counts as meal 0, the same rule Diary's rows use.
  assert.equal(Nutrition.diaryDayKcal([
    { quantity: 1, nutrition: { calories: 6 } },
    { meal: 0, quantity: 1, nutrition: { calories: 6 } },
  ]), 10);
  // A numeric and a string meal id are the same printed meal.
  assert.equal(Nutrition.diaryDayKcal([
    { meal: 2, quantity: 1, nutrition: { calories: 315 } },
    { meal: "2", quantity: 1, nutrition: { calories: 1005 } },
  ]), 1320);
  assert.equal(Nutrition.diaryDayKcal([]), 0);
  assert.equal(Nutrition.diaryDayKcal(null), 0);
});

test('Diary rounds meal and day totals, not single foods', () => {
  const src = read('src/routes/Diary.svelte');
  assert.match(src, /_dayKcal = Nutrition\.diaryDayKcal\(entry\.items\)/, 'day total not the meal sum');
  assert.match(src, /_calTween\.set\(_dayKcal/, 'day gauge not using the meal sum');
  assert.match(src, /const _mealKcal = Nutrition\.roundMealKcal\(items\)/, 'meal header total not the shared rounding');
  assert.match(src, /cal: Nutrition\.roundKcal10\(cal\)/, 'meal footer total not rounded');
  assert.match(src, /displayEnergy\(_dayKcal,/, 'nutrition summary day total not the meal sum');
  assert.match(src, /calories=\{_dayKcal\}/, 'macro ring day total not the meal sum');
  // The single-food row formatter stays an integer of its own.
  assert.match(src, /return Math\.round\(calc\.calories \|\| 0\)/, 'single food kcal changed');
});

test('Week strip day totals equal the diary meal column', () => {
  const src = read('src/components/diary/WeekStrip.svelte');
  assert.match(src, /kcal: Nutrition\.diaryDayKcal\(items\)/, 'week strip total not the meal sum');
});

test('Statistics calories per day equal the diary meal column', () => {
  const src = read('src/routes/Statistics.svelte');
  assert.match(src, /metric === 'calories'\s*\n\s*\? Nutrition\.diaryDayKcal\(items\)/, 'statistics calories not the meal sum');
});

test('Foods table floors macros and keeps one decimal on money columns', () => {
  const foods = read('src/components/foods/FoodListTable.svelte');
  assert.match(foods, /Math\.floor\(n\)/, 'macro grams not floored');
  // 2026-11-29: the cells read the per-100 values once (`_pro`/`_carb`/
  // `_fat`) so the same number can also size the column's ranking bar.
  assert.match(foods, /macroGrams\(_pro\)/);
  assert.match(foods, /macroGrams\(_carb\)/);
  assert.match(foods, /macroGrams\(_fat\)/);
  assert.match(foods, /\{@const _pro = per100\(food, 'proteins'\)\}/);
  assert.match(foods, /money1\(price100\(food\)\)/, 'SEK/100 g not one decimal');
  assert.match(foods, /toFixed\(1\)\.replace\('\.', ','\)/, 'one-decimal formatter missing');
  // SEK per gram of protein, the inverse of the old P/SEK cell (2026-11-20).
  assert.match(foods, /return price \/ protein/, 'SEK/P must divide price by protein');
  assert.match(foods, /kronorPerGramProtein\(food\)/);

  const meals = read('src/components/foods/MealListTable.svelte');
  assert.match(meals, /macroGrams\(r\.proteins\)/);
  assert.match(meals, /macroGrams\(r\.carbohydrates\)/);
  assert.match(meals, /macroGrams\(r\.fat\)/);
  assert.match(meals, /sekPerProtein\(r\)/);
  assert.match(meals, /cost \/ protein/, 'meal SEK/P must divide cost by protein');
});
