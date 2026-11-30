/**
 * Alcohol in standard drinks (user 2026-11-30: "add stats on alcohol as a
 * nutrient or macro also, expressed as equivalent of entered consumption in
 * 4 cl units of 40% alcohol", then "leave it out of diary, just statistics
 * tab").
 *
 * Definition: one unit is 4 cl at 40% ABV = 12.624 g of ethanol, so the
 * count is the stored `alcohol` grams divided by 12.624, one decimal. The
 * grams nutrient and every diary surface stay as they are; only the
 * Statistics picker gains the derived metric.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { alcoholUnits, ALCOHOL_G_PER_UNIT, Nutrition, NUTRIMENTS } from '../src/lib/nutrition.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('alcoholUnits: 4 cl of 40% is one unit, one decimal', () => {
  assert.equal(ALCOHOL_G_PER_UNIT, 12.624);
  assert.equal(alcoholUnits(12.624), 1);
  assert.equal(alcoholUnits(25.248), 2);
  assert.equal(alcoholUnits(32), 2.5);
  assert.equal(alcoholUnits(1), 0.1);
});

test('alcoholUnits: blank is null, zero reads as zero', () => {
  assert.equal(alcoholUnits(null), null);
  assert.equal(alcoholUnits(undefined), null);
  assert.equal(alcoholUnits(''), null);
  assert.equal(alcoholUnits('nope'), null);
  assert.equal(alcoholUnits(-1), null);
  assert.equal(alcoholUnits(0), 0);
  assert.equal(alcoholUnits('12.624'), 1);
});

test('grams stay the stored nutrient; units stay derived', () => {
  assert.ok(NUTRIMENTS.some(n => n.id === 'alcohol' && n.unit === 'g'));
  assert.ok(!NUTRIMENTS.some(n => n.id === 'alcohol_units'));
  assert.equal(Nutrition.alcoholUnits(12.624), 1);
});

test('Statistics lists the metric and derives it from the day total', () => {
  const s = read('src/routes/Statistics.svelte');
  assert.match(s, /id: 'alcohol_units', label: 'Alcohol', unit: 'units'/);
  assert.match(s, /\.\.\.DERIVED_METRICS,/);
  assert.match(s, /alcoholUnits\(totals\.alcohol \?\? 0\)/);
  assert.match(s, /\.\.\.NUTRIMENTS, \.\.\.DERIVED_METRICS, \.\.\.BODY_STATS/);
  assert.match(s, /DERIVED_METRICS\.some\(d => d\.id === m\)/);
  // Its moving average counts blank days as zero (user 2026-11-30).
  assert.match(s, /movingAverage\(values, _smaDays, \{ zeroFill: metric === 'alcohol_units' \}\)/);
});

test('the diary surfaces never mention the derived metric', () => {
  const files = [
    'src/routes/Diary.svelte',
    'src/components/diary/DaySummaryBar.svelte',
    'src/routes/MealEditor.svelte',
  ];
  for (const p of files) {
    if (!existsSync(new URL(`../${p}`, import.meta.url))) continue;
    assert.doesNotMatch(read(p), /alcohol_units/);
  }
});
