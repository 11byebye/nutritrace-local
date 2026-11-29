<script>
  /**
   * Comparison table for the Meals and Recipes tabs (sysadmin 2026-11-19).
   *
   * The cards answer "which one was that"; this answers "which of my meals is
   * leaner or cheaper per serving". Macros come from the stored per-serving
   * nutrition, money from the ingredient price snapshots, so a recipe's whole
   * batch is never compared as one serving.
   *
   * A meal whose ingredients are only partly priced shows the sum of the
   * priced ones and a trailing `*`; the legend text stayed off the page
   * (user 2026-11-19: keep the marker, drop the explainer), so the cell's
   * title carries the words.
   */
  import { _ } from 'svelte-i18n';
  import { Nutrition, kcalPer100g } from '../../lib/nutrition.js';
  import { energyUnit } from '../../stores/settings.js';
  import { mealRollup } from '../../lib/meal-rollup.js';

  export let foods = [];
  export let isRecipe = false;
  export let pickMode = false;
  export let selectedFoods = new Set();
  export let onPick = () => {};
  export let onSelect = () => {};

  let sortKey = 'name';
  let sortDir = 1;

  // The type filter lives in the table bar, with the same chip markup and
  // classes as the Foods table's chips: no chip marked shows every row, and
  // marking one shows only that type (tap it again to clear).
  const TYPE_CHIPS = [
    { key: 'breakfast', icon: 'breakfast_dining' },
    { key: 'cooked', icon: 'dinner_dining' },
    { key: 'other', icon: 'more_horiz' },
  ];
  let typeFilter = '';

  const COLUMNS = [
    { key: 'name', label: 'foods.list.name', align: 'left' },
    { key: 'kcal_100g', label: 'foods.list.kcal_100g', align: 'right' },
    { key: 'weight', label: 'foods.list.weight', align: 'right' },
    { key: 'calories', label: 'foods.list.kcal', align: 'right' },
    { key: 'proteins', label: 'foods.list.protein', align: 'right' },
    { key: 'carbohydrates', label: 'foods.list.carbs', align: 'right' },
    { key: 'fat', label: 'foods.list.fat', align: 'right' },
    { key: 'price', label: 'foods.list.price', align: 'right' },
    { key: 'protein_sek', label: 'foods.list.protein_sek', align: 'right' },
  ];

  $: rows = foods
    .filter((food) => !typeFilter || (food.meal_type || '') === typeFilter)
    .map((food) => ({ food, r: mealRollup(food) }));

  function sortBy(key) {
    if (sortKey === key) sortDir = -sortDir;
    else {
      sortKey = key;
      sortDir = key === 'name' ? 1 : -1;
    }
  }

  function sortValue(row, key) {
    if (key === 'name') return String(row.food.name || '').toLowerCase();
    if (key === 'weight') return row.r.totalGrams ?? -1;
    if (key === 'kcal_100g') return kcalPer100gRow(row.r) ?? -1;
    return row.r[key] ?? -1;
  }

  $: sorted = (() => {
    const list = [...rows];
    list.sort((a, b) => {
      const va = sortValue(a, sortKey);
      const vb = sortValue(b, sortKey);
      if (typeof va === 'string' || typeof vb === 'string') {
        return String(va).localeCompare(String(vb), 'sv') * sortDir;
      }
      return (va - vb) * sortDir;
    });
    return list;
  })();

  // Macros are whole grams, rounded DOWN (user 2026-11-20), matching the
  // Foods table beside it.
  function macroGrams(value) {
    if (value == null) return '';
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    return String(Math.floor(n));
  }

  /** Energy density per serving: the stored calories are per serving, so
   *  the weight must be too (`totalGrams` is the batch for a recipe). This
   *  is the one number a meal has that its kcal cell does not: kcal per
   *  100 g, the same direction as a shelf label (user 2026-11-29). Null
   *  when the row has no kcal or no weight, which leaves the cell blank. */
  function kcalPer100gRow(r) {
    if (!r || r.totalGrams == null || r.calories == null) return null;
    const servings = Number(r.servings) > 0 ? Number(r.servings) : 1;
    return kcalPer100g(r.totalGrams / servings, r.calories);
  }

  // Rows rank against the biggest value in their own column on screen, so a
  // column of bars compares the visible meals, not an absolute scale.
  // Each reduce names `rows` in the statement itself: a helper that read it
  // inside its body would hide the dependency from Svelte's compiler, and
  // the reactive statement could run before `rows` exists (the Foods tab
  // spun forever on 2026-11-29 for exactly that reason).
  $: _maxDensity = rows.reduce((m, row) => Math.max(m, kcalPer100gRow(row.r) ?? 0), 0);
  $: _maxPro  = rows.reduce((m, row) => Math.max(m, Number(row.r.proteins) || 0), 0);
  $: _maxCarb = rows.reduce((m, row) => Math.max(m, Number(row.r.carbohydrates) || 0), 0);
  $: _maxFat  = rows.reduce((m, row) => Math.max(m, Number(row.r.fat) || 0), 0);
  function barPct(value, max) {
    if (!(Number(value) > 0) || !(max > 0)) return 0;
    return Math.max(1, Math.min(100, (value / max) * 100));
  }

  function ratio1(value) {
    if (value == null) return '';
    return Number(value).toFixed(1).replace('.', ',');
  }

  function grams(value) {
    if (value == null) return '';
    return `${Math.round(value)} g`;
  }

  function priceCell(value, partial) {
    const text = money(value);
    if (!text) return '';
    return partial ? `${text} *` : text;
  }

  function money(value) {
    if (value == null) return '';
    return value.toFixed(2).replace('.', ',');
  }

  // SEK per gram of protein (reversed from P/SEK, user 2026-11-20); the
  // per-serving cost over the per-serving protein, one decimal like the
  // Foods table.
  function sekPerProtein(r) {
    const cost = r?.costPerServing;
    const protein = r?.proteins;
    if (cost == null || protein == null || protein <= 0) return '';
    return Number(cost / protein).toFixed(1).replace('.', ',');
  }

  function activate(food) {
    if (pickMode) onSelect(food);
    else onPick(food);
  }
</script>

<div class="listview">
  <div class="listview-bar">
    {#each TYPE_CHIPS as t}
      <button type="button" class="chip" class:on={typeFilter === t.key}
        aria-pressed={typeFilter === t.key}
        on:click={() => (typeFilter = typeFilter === t.key ? '' : t.key)}>
        <span class="material-symbols-rounded chip-icon">{t.icon}</span>
        {$_(`meal_type.${t.key}`)}
      </button>
    {/each}
  </div>
  <div class="listview-scroll">
    <table class="food-table">
      <thead>
        <tr>
          {#each COLUMNS as col}
            <th class="col-{col.key}" class:right={col.align === 'right'}>
              <button type="button" class="th-sort" class:active={sortKey === col.key}
                on:click={() => sortBy(col.key)}
                title={$_('foods.list.sort_by', { values: { col: $_(col.label) } })}>
                {$_(col.label)}
                {#if sortKey === col.key}
                  <span class="material-symbols-rounded th-arrow">{sortDir > 0 ? 'arrow_upward' : 'arrow_downward'}</span>
                {/if}
              </button>
            </th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#if sorted.length === 0}
          <tr class="empty-row">
            <td colspan={COLUMNS.length}>{isRecipe ? $_('foods.list.empty_recipes') : $_('foods.list.empty_meals')}</td>
          </tr>
        {/if}
        {#each sorted as { food, r } (food.id)}
          {@const _sel = selectedFoods.has(food)}
          {@const _energy = r.calories == null ? null : Nutrition.displayEnergy(r.calories, $energyUnit)}
          <tr class="food-row" class:marked={_sel} tabindex="0" role="button"
            on:click={() => activate(food)}
            on:keydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(food); } }}>
            <td class="col-name">
              <span class="cell-name">{food.name}</span>
              {#if food._shared_by}
                <span class="cell-brand">by {food._shared_by}</span>
              {/if}
            </td>
            <td class="col-kcal_100g right bar-td" title={$_('foods.list.kcal_bar_hint')}>
              {#if kcalPer100gRow(r) > 0}
                <span class="bar-fill" style="width:{barPct(kcalPer100gRow(r), _maxDensity)}%;--bar-color:var(--macro-calories)"></span>
                <span class="bar-val">{ratio1(kcalPer100gRow(r))}</span>
              {/if}
            </td>
            <td class="col-weight right">{grams(r.totalGrams)}</td>
            <td class="col-calories right">{_energy ? `${_energy.value.toLocaleString()} ${_energy.unit}` : ''}</td>
            <td class="col-proteins right bar-td" title={$_('foods.list.kcal_bar_hint')}>
              {#if r.proteins > 0}
                <span class="bar-fill" style="width:{barPct(r.proteins, _maxPro)}%;--bar-color:var(--macro-protein)"></span>
              {/if}
              <span class="bar-val">{macroGrams(r.proteins)}</span>
            </td>
            <td class="col-carbohydrates right bar-td" title={$_('foods.list.kcal_bar_hint')}>
              {#if r.carbohydrates > 0}
                <span class="bar-fill" style="width:{barPct(r.carbohydrates, _maxCarb)}%;--bar-color:var(--macro-carbs)"></span>
              {/if}
              <span class="bar-val">{macroGrams(r.carbohydrates)}</span>
            </td>
            <td class="col-fat right bar-td" title={$_('foods.list.kcal_bar_hint')}>
              {#if r.fat > 0}
                <span class="bar-fill" style="width:{barPct(r.fat, _maxFat)}%;--bar-color:var(--macro-fat)"></span>
              {/if}
              <span class="bar-val">{macroGrams(r.fat)}</span>
            </td>
            <td class="col-price right" title={r.partial ? $_('foods.list.partial_note') : null}>{priceCell(r.totalCost, r.partial)}</td>
            <td class="col-protein_sek right" title={r.partial ? $_('foods.list.partial_note') : null}>{sekPerProtein(r)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<style>
  .listview { display: flex; flex-direction: column; gap: 8px; }
  .listview-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 11px;
    border-radius: var(--radius-full);
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-3);
    font-size: 12px;
    cursor: pointer;
  }
  .chip.on {
    background: var(--accent-dim);
    border-color: transparent;
    color: var(--accent);
  }
  .chip-icon { font-size: 15px; }
  .listview-scroll {
    overflow-x: auto;
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--surface-1);
  }
  .empty-row td { text-align: center; color: var(--text-3); padding: 18px 10px; }
  .food-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }
  thead th {
    position: sticky;
    top: 0;
    background: var(--surface-1);
    border-bottom: 1px solid var(--border);
    padding: 0;
    font-weight: 600;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--text-3);
    white-space: nowrap;
  }
  .th-sort {
    display: flex;
    align-items: center;
    gap: 2px;
    width: 100%;
    padding: 8px 10px;
    background: none;
    border: none;
    color: inherit;
    font: inherit;
    text-transform: inherit;
    letter-spacing: inherit;
    cursor: pointer;
  }
  .right .th-sort, th.right { justify-content: flex-end; }
  .th-sort.active { color: var(--text-1); }
  .th-arrow { font-size: 13px; }
  tbody tr {
    border-bottom: 1px solid var(--border);
    cursor: pointer;
  }
  tbody tr:last-child { border-bottom: none; }
  tbody tr:hover { background: var(--surface-2); }
  tbody tr.marked { background: color-mix(in srgb, var(--accent) 12%, transparent); }
  tbody tr:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  td {
    padding: 7px 10px;
    vertical-align: top;
  }
  td.right {
    text-align: right;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  /* Ranking bars: full-height cell background, left-anchored so it grows to
     the right under the number, tinted with its own column's macro colour.
     Same treatment as the Foods table so the two read as one control. */
  td.bar-td { position: relative; overflow: hidden; }
  .bar-fill {
    position: absolute; top: 0; bottom: 0; left: 0;
    background: color-mix(in srgb, var(--bar-color) 34%, transparent);
    box-shadow: inset -2px 0 0 color-mix(in srgb, var(--bar-color) 85%, transparent);
    pointer-events: none;
  }
  .bar-val { position: relative; }
  .col-name { min-width: 190px; }
  /* Phone: the table scrolls sideways with the name pinned, so a row keeps
     its identity while the numbers slide. */
  @media (max-width: 719px) {
    .food-table { font-size: 12px; }
    thead th, td { padding: 6px 7px; }
    .col-name { min-width: 150px; }
    .chip { padding: 4px 9px; font-size: 11px; }
    th.col-name, td.col-name {
      position: sticky;
      left: 0;
      z-index: 2;
      background: color-mix(in srgb, var(--accent) 8%, var(--surface-1));
      box-shadow: 1px 0 0 var(--border), 3px 0 8px -4px rgba(0, 0, 0, 0.35);
    }
    th.col-name { background: color-mix(in srgb, var(--accent) 14%, var(--surface-1)); }
  }
  .cell-name { display: flex; align-items: center; gap: 4px; color: var(--text-1); }
  .cell-brand { display: block; font-size: 11px; color: var(--text-3); }
</style>
