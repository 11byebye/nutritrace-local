/**
 * Minimum floor beside a goal (user 2026-11-28/29: "besides goal add min
 * level goal as secondary optional level").
 *
 * The stored target stays one number (max cap or min to reach); `g.floor` is
 * a second, optional, absolute number meaning "do not land under this". It
 * resolves to null when unset, so every existing goal entry behaves exactly
 * as before and an empty floor is off, not zero.
 *
 * The editor and the chart live in Svelte components, so the wiring block
 * fails if a refactor drops the control or the dashed line.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { resolveFloor, resolveGoalFor, resolveRangeGoal } from '../src/lib/goal-resolver.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('resolveFloor: a positive number, otherwise null', () => {
  assert.equal(resolveFloor({ max: 2200, floor: 1800 }), 1800);
  assert.equal(resolveFloor({ max: 2200 }), null);
  assert.equal(resolveFloor({ floor: 0 }), null);
  assert.equal(resolveFloor({ floor: -5 }), null);
  assert.equal(resolveFloor({ floor: '' }), null);
  assert.equal(resolveFloor({ floor: 'nope' }), null);
  assert.equal(resolveFloor(null), null);
});

test('a floor does not change the target resolvers', () => {
  const g = { max: 2200, floor: 1800, sharedGoal: true };
  assert.equal(resolveRangeGoal(g), 2200);
  assert.equal(resolveGoalFor(g, '2026-11-29'), 2200);
  assert.equal(resolveRangeGoal({ min: 90, floor: 70 }), 90);
});

test('Goals editor: the floor is optional, absolute, and shared-only', () => {
  const src = read('src/routes/Goals.svelte');
  assert.match(src, /let editHasFloor\s+= false;/, 'editor state missing');
  assert.match(src, /editHasFloor\s+= Number\(g\.floor\) > 0;/, 'existing floor not read back');
  assert.match(src, /entry\.floor = floorVal/, 'floor not saved');
  assert.match(src, /editHasFloor && !editIsMin && !editIsPercent/, 'floor must not apply to a min target or a percent goal');
  assert.match(src, /goals_page\.editor\.min_floor_value/, 'floor input missing');
});

test('Statistics: the floor draws as its own dashed line', () => {
  const src = read('src/routes/Statistics.svelte');
  assert.match(src, /import \{ resolveRangeGoal, resolveFloor \}/, 'resolver not imported');
  assert.match(src, /let _floorVal = resolveFloor\(\$goals && \$goals\[metric\]\)/, 'floor not resolved for the metric');
  assert.match(src, /label: 'Min'/, 'no Min dataset');
  assert.match(src, /borderDash: \[2, 3\]/, 'floor must dash tighter than the goal');
  assert.match(src, /if \(_floorVal != null\) plotted\.push\(_floorVal\)/, 'floor not folded into the scale');
});

test('i18n: the floor strings exist in English', () => {
  const en = JSON.parse(read('src/i18n/en.json')).goals_page.editor;
  assert.ok(en.min_floor, 'toggle label missing');
  assert.ok(en.min_floor_on && en.min_floor_off, 'toggle hints missing');
  assert.ok(en.min_floor_value, 'value label missing');
});
