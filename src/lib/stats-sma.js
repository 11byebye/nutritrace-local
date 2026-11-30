/**
 * stats-sma.js — trailing simple moving average for the Statistics chart.
 *
 * The chart already draws two other reference lines: `Average` is the flat
 * mean of the whole range and `Trend` is a linear regression. Neither is a
 * rolling mean, so a reading that jumps today barely moves them. This helper
 * answers the other question: "what does the last N days look like?"
 *
 * Rules (user request 2026-11-26, corrected 2026-11-29):
 *  - simple, not weighted: every finite value in the trailing window counts once
 *  - gaps are skipped, never counted as zero, so a day with no weigh-in does
 *    not drag the line down
 *  - the window is the last N LOGGED values, not the last N calendar slots
 *    (user 2026-11-29: "a day without data cant nudge a day with data out
 *    of the days used for calc"). An empty day inside the calendar span
 *    used to consume a slot and push a real weigh-in out, so a sparse
 *    weight series averaged fewer points than the user asked for
 *  - a point is drawn only when the window holds at least `minCount` values,
 *    so a lone reading cannot paint a fake flat line over its neighbour
 *  - windows at the left edge of the range are shorter, which keeps a 7-day
 *    line useful on a 7-day range instead of a single dot
 *
 * Consumption metrics opt into `zeroFill` (user 2026-11-30: "for the alcohol,
 * the moving average should include blank days in its window so that it flat
 * lines zero after 7 days with no alcohol"). For those, a day with nothing
 * logged IS a real observation of 0: the window is the last N calendar slots,
 * blanks count as zero, and a point is drawn on every slot so the line stays
 * continuous and reaches zero exactly N days after the last drink.
 */

export const SMA_WINDOW_MIN = 2;
export const SMA_WINDOW_MAX = 90;
export const SMA_WINDOW_DEFAULT = 7;

/**
 * Clamp a user-entered window to a whole number of days.
 * @param {unknown} value
 * @returns {number}
 */
export function clampSmaWindow(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return SMA_WINDOW_DEFAULT;
  return Math.min(SMA_WINDOW_MAX, Math.max(SMA_WINDOW_MIN, n));
}

/**
 * Trailing simple moving average, one entry per input value.
 *
 * The window holds the last `window` finite values up to and including the
 * current index, so an empty day neither counts as zero nor evicts an older
 * reading. A point is still drawn only on a day that has its own value: the
 * line spans the gaps (spanGaps), it does not carry a flat mean across them.
 *
 * @param {Array<number|null|undefined>} values
 * @param {number} window how many logged values the mean spans (clamped >= 1)
 * @param {{ minCount?: number, zeroFill?: boolean }} [opts] finite values
 *   required to draw a point; `zeroFill` counts blank days as zero and draws
 *   every slot (consumption metrics: a day without alcohol is 0 units)
 * @returns {Array<number|null>} rounded to one decimal, null where no average
 */
export function movingAverage(values, window, { minCount = 2, zeroFill = false } = {}) {
  const list = values || [];
  const n = Math.max(1, Math.floor(Number(window)) || 1);
  const need = Math.max(1, Math.min(Number(minCount) || 1, n));
  const out = new Array(list.length).fill(null);
  if (zeroFill) {
    for (let i = 0; i < list.length; i++) {
      const start = Math.max(0, i - n + 1);
      let sum = 0;
      for (let j = start; j <= i; j++) {
        const v = Number(list[j]);
        sum += Number.isFinite(v) ? v : 0;
      }
      out[i] = Math.round((sum / (i - start + 1)) * 10) / 10;
    }
    return out;
  }
  const logged = [];
  for (let i = 0; i < list.length; i++) {
    const v = list[i];
    if (!Number.isFinite(v)) continue;
    logged.push(v);
    const take = logged.length > n ? logged.slice(logged.length - n) : logged;
    if (take.length >= need) {
      const sum = take.reduce((a, b) => a + b, 0);
      out[i] = Math.round((sum / take.length) * 10) / 10;
    }
  }
  return out;
}
