<script>
  /**
   * Macro Split ring for the meal editor (user 2026-11-29: "a graphic of
   * meal macro breakdown inside meal edit view").
   *
   * Same drawing language as the diary's MacroRing: solid accent shades
   * (never a gradient), a fixed degree gap between slices, and the calorie
   * colour in the centre. It is a different component only because the
   * editor has no calorie goal to fill against and sits at a third of the
   * diary's size — the geometry below is MacroRing's, scaled.
   */
  import { _ } from 'svelte-i18n';
  import { energyUnit, diaryMacroValues } from '../../stores/settings.js';
  import { Nutrition } from '../../lib/nutrition.js';

  export let calories = 0;
  export let proteins = 0;
  export let carbohydrates = 0;
  export let fat = 0;

  const SIZE = 92;
  const STROKE = 10;
  const R = (SIZE - STROKE) / 2;
  const C = 2 * Math.PI * R;
  const GAP = 4;
  const ARC_R = R - STROKE - 3;

  $: fatKcal = (Number(fat) || 0) * 9;
  $: carbKcal = (Number(carbohydrates) || 0) * 4;
  $: protKcal = (Number(proteins) || 0) * 4;
  $: total = fatKcal + carbKcal + protKcal;

  function arcPath(startFrac, frac) {
    const gapDeg = (GAP / C) * 360;
    const a0 = startFrac * 360 + gapDeg / 2;
    const a1 = (startFrac + frac) * 360 - gapDeg / 2;
    if (a1 <= a0) return '';
    const pt = (d) => {
      const t = ((d - 90) * Math.PI) / 180;
      return [SIZE / 2 + ARC_R * Math.cos(t), SIZE / 2 + ARC_R * Math.sin(t)];
    };
    const [x0, y0] = pt(a0);
    const [x1, y1] = pt(a1);
    return `M ${x0} ${y0} A ${ARC_R} ${ARC_R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  }

  $: frac = (v) => (total > 0 ? Math.min(v / total, 1) : 0);
  $: fatPath = arcPath(0, frac(fatKcal));
  $: carbPath = arcPath(frac(fatKcal), frac(carbKcal));
  $: protPath = arcPath(frac(fatKcal + carbKcal), frac(protKcal));

  // Largest-remainder rounding so the three percentages always sum to 100.
  $: pcts = (() => {
    if (total <= 0) return { fat: 0, carbs: 0, protein: 0 };
    const raw = { fat: fatKcal / total * 100, carbs: carbKcal / total * 100, protein: protKcal / total * 100 };
    const floored = { fat: Math.floor(raw.fat), carbs: Math.floor(raw.carbs), protein: Math.floor(raw.protein) };
    let left = 100 - floored.fat - floored.carbs - floored.protein;
    const order = [['fat', raw.fat - floored.fat], ['carbs', raw.carbs - floored.carbs], ['protein', raw.protein - floored.protein]]
      .sort((a, b) => b[1] - a[1]);
    const out = { ...floored };
    for (const [k] of order) { if (left <= 0) break; out[k]++; left--; }
    return out;
  })();

  $: _cals = Nutrition.displayEnergy(calories, $energyUnit);
</script>

<div class="msplit">
  <div class="msplit-ring">
    <svg width={SIZE} height={SIZE} viewBox="0 0 {SIZE} {SIZE}">
      <circle cx={SIZE/2} cy={SIZE/2} r={R} fill="none" stroke="var(--surface-3)" stroke-width={STROKE} />
      {#if total > 0}
        <path d={fatPath} fill="none" stroke="var(--macro-fat)" stroke-width={STROKE - 2} stroke-linecap="butt" />
        <path d={carbPath} fill="none" stroke="var(--macro-carbs)" stroke-width={STROKE - 2} stroke-linecap="butt" />
        <path d={protPath} fill="none" stroke="var(--macro-protein)" stroke-width={STROKE - 2} stroke-linecap="butt" />
      {/if}
    </svg>
    <div class="msplit-center">
      <span class="msplit-cals">{_cals.value.toLocaleString()}</span>
      <span class="msplit-unit">{_cals.unit}</span>
    </div>
  </div>
  <div class="msplit-legend">
    <span class="msplit-item"><span class="dot p"></span><span class="msplit-val" style="color:var(--macro-protein)">{#if $diaryMacroValues === 'percent'}{pcts.protein}%{:else}{Math.round(Number(proteins) || 0)} g{/if}</span><span class="msplit-lbl">{$_('diary_deep.protein')}</span></span>
    <span class="msplit-item"><span class="dot c"></span><span class="msplit-val" style="color:var(--macro-carbs)">{#if $diaryMacroValues === 'percent'}{pcts.carbs}%{:else}{Math.round(Number(carbohydrates) || 0)} g{/if}</span><span class="msplit-lbl">{$_('diary_deep.carbs')}</span></span>
    <span class="msplit-item"><span class="dot f"></span><span class="msplit-val" style="color:var(--macro-fat)">{#if $diaryMacroValues === 'percent'}{pcts.fat}%{:else}{Math.round(Number(fat) || 0)} g{/if}</span><span class="msplit-lbl">{$_('diary_deep.fat')}</span></span>
  </div>
</div>

<style>
  .msplit {
    display: flex; align-items: center; gap: 16px;
    padding: 4px 0 10px; border-bottom: 1px solid var(--border);
    margin-bottom: 8px;
  }
  .msplit-ring { position: relative; width: 92px; height: 92px; flex-shrink: 0; }
  .msplit-ring svg { display: block; overflow: visible; }
  .msplit-center {
    position: absolute; inset: 0;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0;
  }
  .msplit-cals { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; line-height: 1; color: var(--macro-calories); }
  .msplit-unit { font-size: 9px; font-weight: 500; color: var(--text-2); }
  .msplit-legend { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .msplit-item { display: flex; align-items: center; gap: 6px; }
  .dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
  .dot.p { background: var(--macro-protein); }
  .dot.c { background: var(--macro-carbs); }
  .dot.f { background: var(--macro-fat); }
  .msplit-val { font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .msplit-lbl { font-size: 11px; color: var(--text-3); }
</style>
