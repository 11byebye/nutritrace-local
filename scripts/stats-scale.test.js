/**
 * stats-scale — the 5 kg weight window and 1 kg grid on the Statistics chart.
 *
 * Behaviour pinned by the user request (2026-12-03): the weight y-axis
 * floors and ceilings on the nearest 5 kg beyond the plotted values, the goal
 * included. With a max of 88 and a goal of 78 the window is 75..90, and the
 * axis draws a gridline every 1 kg rather than every 2.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { snapForMetric, snappedRange, tickStepForMetric } from '../src/lib/stats-scale.js';

test('snappedRange: nothing finite returns null', () => {
  assert.equal(snappedRange([]), null);
  assert.equal(snappedRange([null, undefined, NaN]), null);
  assert.equal(snappedRange(null), null);
});

test('snappedRange: rounds out to the nearest 5 kg', () => {
  assert.deepEqual(snappedRange([80, 88], { step: 5 }), { min: 80, max: 90 });
});

test('snappedRange: the goal is just another plotted value', () => {
  // data 80..88, goal 78 -> floor 75, ceiling 90 (the user's example).
  assert.deepEqual(snappedRange([80, 88, 78], { step: 5 }), { min: 75, max: 90 });
});

test('snappedRange: a reading already on the grid keeps the grid as its edge', () => {
  assert.deepEqual(snappedRange([85, 88.2], { step: 5 }), { min: 85, max: 90 });
});

test('snappedRange: a single reading still gets one step of air each way', () => {
  assert.deepEqual(snappedRange([85], { step: 5 }), { min: 80, max: 90 });
});

test('snappedRange: gaps are skipped, not zero-filled', () => {
  assert.deepEqual(snappedRange([null, 90, null, 86], { step: 5 }), { min: 85, max: 90 });
});

test('snappedRange: decimals, and the zero floor', () => {
  assert.deepEqual(snappedRange([80.44, 88.06], { step: 5 }), { min: 80, max: 90 });
  assert.deepEqual(snappedRange([-3, 4], { step: 5 }), { min: 0, max: 5 });
  assert.deepEqual(snappedRange([-3, 4], { step: 5, floorZero: false }), { min: -5, max: 5 });
});

test('snapForMetric: only weight snaps, and lb gets the kg equivalent', () => {
  assert.equal(snapForMetric('weight', 'kg'), 5);
  assert.equal(snapForMetric('weight', 'lb'), 11.0231);
  assert.equal(snapForMetric('weight', undefined), 5);
  assert.equal(snapForMetric('calories', 'kg'), 0);
  assert.equal(snapForMetric('waist', 'kg'), 0);
});

test('tickStepForMetric: weight draws every kg, others keep automatic ticks', () => {
  assert.equal(tickStepForMetric('weight', 'kg'), 1);
  assert.equal(tickStepForMetric('weight', 'lb'), 2.20462);
  assert.equal(tickStepForMetric('calories', 'kg'), 0);
});

// Wiring guards, in the repo's static-analysis style: the helper existing
// is not the feature; the chart and the Goals page must actually use it.
import { readFileSync } from 'node:fs';

const statsRoute = readFileSync(new URL('../src/routes/Statistics.svelte', import.meta.url), 'utf8');
const goalsRoute = readFileSync(new URL('../src/routes/Goals.svelte', import.meta.url), 'utf8');

test('Statistics wires the snapped range into the y scale', () => {
  assert.match(statsRoute, /import \{ snapForMetric, snappedRange, tickStepForMetric \} from '\.\.\/lib\/stats-scale\.js'/);
  assert.match(statsRoute, /const _snap = snapForMetric\(metric, \$weightUnit\)/);
  assert.match(statsRoute, /const _tickStep = tickStepForMetric\(metric, \$weightUnit\)/);
  assert.match(statsRoute, /_scaleRange = snappedRange\(plotted, \{ step: _snap \}\)/);
  assert.match(statsRoute, /min: _scaleRange\.min/);
  assert.match(statsRoute, /max: _scaleRange\.max/);
  assert.match(statsRoute, /stepSize: _tickStep/);
});

test('Goals keeps a Weight row on Your Goals', () => {
  assert.match(goalsRoute, /\$: yourBodyStats = \(\(\) => \{/);
  assert.match(goalsRoute, /\{#each yourBodyStats as stat, i\}/);
});
