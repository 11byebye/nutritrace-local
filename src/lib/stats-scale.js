/**
 * stats-scale.js — the y-axis window for the Statistics chart.
 *
 * Weight is plotted on a 5 kg grid: the floor is the nearest 5 kg below the
 * lowest plotted value and the ceiling the nearest 5 kg above the highest,
 * the goal included (user 2026-12-03). A goal of 78 with data maxing at 88
 * renders 75..90. The y axis then draws a grid line every 1 kg.
 *
 * Only metrics listed in SNAP_KG get a window today; everything else keeps
 * the existing auto-fit (add an entry to snap another metric). The step is
 * expressed in kg and converted for pound display, so 5 renders as 11.02 lb
 * rather than 5 lb.
 */

const KG_TO_LB = 2.20462;

/** Snap in kg per metric. A missing entry means "no explicit window". */
const SNAP_KG = {
  weight: 5,
};

/**
 * The window step for a metric in display units, or 0 when it gets none.
 * @param {string} metric
 * @param {string} [weightUnit] 'kg' | 'lb'
 * @returns {number}
 */
export function snapForMetric(metric, weightUnit) {
  const kg = SNAP_KG[metric];
  if (!kg) return 0;
  return weightUnit === 'lb' ? kg * KG_TO_LB : kg;
}

/**
 * The gridline spacing for a metric in display units, or 0 when the chart
 * should keep Chart.js's automatic ticks. Weight reads every 1 kg.
 * @param {string} metric
 * @param {string} [weightUnit] 'kg' | 'lb'
 * @returns {number}
 */
export function tickStepForMetric(metric, weightUnit) {
  if (!SNAP_KG[metric]) return 0;
  return weightUnit === 'lb' ? KG_TO_LB : 1;
}

/**
 * A window rounded outward to the nearest multiple of `step` around every
 * finite value handed in. `floorZero` keeps a body measurement from starting
 * below zero, which is never real.
 *
 * Values are rounded to six decimals because a pound step is 11.0231, and a
 * tick label carrying float noise is worse than the rounding.
 *
 * @param {Array<number|null|undefined>} values
 * @param {{ step?: number, floorZero?: boolean }} [opts]
 * @returns {{ min: number, max: number } | null} null when nothing finite
 */
export function snappedRange(values, { step = 5, floorZero = true } = {}) {
  const nums = (values || []).filter((v) => Number.isFinite(v));
  if (!nums.length) return null;
  const s = Number.isFinite(step) && step > 0 ? step : 1;
  let min = Math.floor(Math.min(...nums) / s) * s;
  let max = Math.ceil(Math.max(...nums) / s) * s;
  // A single reading on the grid has no window otherwise: give it one step
  // of air on each side, the same rule the two-sided case follows.
  if (min === max) {
    min -= s;
    max += s;
  }
  if (floorZero && min < 0) min = 0;
  const round = (v) => Math.round(v * 1e6) / 1e6;
  return { min: round(min), max: round(max) };
}
