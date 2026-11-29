<script>
  /**
   * Comparison table for the Foods tab.
   *
   * The card list answers "what did I eat before"; this answers "which of
   * these is cheaper or leaner per 100". So every number is normalised to 100
   * of the food's own unit (g or ml) — a 700 g pack and a 150 ml glass then
   * sit side by side honestly — and the stored portion is shown in its own
   * column instead of silently changing the basis (2026-11-17: a wine batch
   * stored at 150 ml read "per 150" beside everything else "per 100").
   *
   * Units that are not mass or volume (each, slice) cannot be normalised, so
   * those cells stay blank rather than showing a confident wrong number.
   * The two money columns are mass-only on purpose: the fork's price math
   * divides by package grams, so an ml food gets no SEK/100 and no SEK/P
   * rather than a number that pretends 1 ml = 1 g.
   */
  import { _ } from 'svelte-i18n';
  import { Nutrition } from '../../lib/nutrition.js';
  import { energyUnit, foodsSort } from '../../stores/settings.js';

  export let foods = [];
  export let manageMode = false;
  export let manageSelected = new Set();
  export let pickMode = false;
  export let selectedFoods = new Set();
  export let onPick = () => {};
  export let onManage = () => {};
  export let onSelect = () => {};

  const MASS_UNITS = new Set(['g', 'ml']);

  // Sort mode lives in the existing `foodsSort` setting (alpha | most | recent),
  // so the list remembers it and the Settings page agrees. A header click sorts
  // by that column instead; changing the mode re-applies the chosen order.
  const MODE_KEY = { alpha: 'name', most: 'usage', recent: 'recent' };
  let sortKey = MODE_KEY[$foodsSort] || 'name';
  let sortDir = sortKey === 'name' ? 1 : -1;

  function setSortMode(e) {
    const mode = e.currentTarget.value;
    foodsSort.set(mode);
    sortKey = MODE_KEY[mode] || 'name';
    sortDir = sortKey === 'name' ? 1 : -1;
  }

  // One exclusive filter, Food by default. The chips are a selector, not a
  // set of toggles: Food shows the whole library, a category shows only its
  // rows. Alcohol owns its rows, so a wine never appears under Beverage.
  let filter = 'food';

  // Alcohol is its own category, never a drink. "Sprite" contains "sprit",
  // so every word here needs its boundaries.
  const ALCOHOL_RE = /\bvin\b|\böl\b|\bipa\b|\blager\b|\bcider\b|\bsprit\b|whisk(e)?y|\bgin\b|\brom\b|\bvodka\b|sangria|glögg|mousserande|prosecco|champagne|cava/i;

  // Snacks, Meat, Fish and Veg. The stored category decides when there is
  // one; only an untagged row falls back to name words (2026-11-19, user:
  // "kebabsås and a lot of products that ARE NOT meat are still showing when
  // selecting MEAT"). Category-first is why "Kebabsås" (Kryddor) and
  // "Fiskfilé" (Fisk) never reach Meat.
  const TAG_DEFS = [
    { key: 'snacks', label: 'foods.list.tag_snacks', icon: 'cookie',
      cat: /socker|sötsak|glass|godis|choklad|snack/i,
      re: /chips|ostbåg|popcorn|jordnöt|cashew|mandel|\bnöt|godis|choklad|kaka\b|kakor|kex|glass|snack|salami|chark|saltad/i },
    { key: 'meat', label: 'foods.list.tag_meat', icon: 'kebab_dining',
      cat: /kött|fågel/i,
      re: /\bkyckling|\bfläsk|\bnötkött|\bkött|\bfärs\b|\bbacon|\bskinka|\bkorv\b|\bsalami|\bkalkon|\blamm\b|\bkalv\b|\bkebab|\bhamburgare|\bbiff\b|\bfilé\b|\bfransyska|köttfärs|nötfärs|fläskfärs/i },
    { key: 'fish', label: 'foods.list.tag_fish', icon: 'set_meal',
      cat: /fisk|skaldjur/i,
      re: /\bfisk|torsk|makrill|\blax\b|\bsill\b|tonfisk|räkor|kräftor|krabba|mussla|skaldjur|sardine?r|forell|abborre|gädda|hälleflundra|sej\b|sik\b/i },
    { key: 'veg', label: 'foods.list.tag_veg', icon: 'eco',
      cat: /grönsak|rotfrukt|potatis/i,
      re: /grönsak|tomat|gurka|paprika|spenat|broccoli|blomkål|morot|\blök|potatis|kål|zucchini|svamp|avokado|majs|böna|lins|kikärt|\bärt|rödbeta|kålrot|purjolök|vitlök|fänkål|sparris|ingefära/i },
  ];

  // A fish word beats a meat word, and a sauce or a composite dish beats
  // both, so a fallback row cannot be filed by a word that only rides along.
  const FISH_WORD_RE = /\bfisk|torsk|makrill|\blax\b|\bsill\b|tonfisk|räkor|skaldjur|sardine?r/i;
  const GUARD_RE = /\bsås\b|dressing|ketchup|majonnäs|\bolja\b|buljong|sallad|baguette|bagel|wrap|pizza|paj\b|smörgås/i;

  /** The API maps `category` to a one-element `categories` array; the scalar
   *  is gone by the time a food reaches this table. */
  function catText(food) {
    const list = food?.categories;
    if (Array.isArray(list) && list.length) return list.join(' ');
    return String(food?.category || '');
  }

  function isAlcohol(food) {
    if (Number(food?.nutrition?.alcohol) > 0) return true;
    return ALCOHOL_RE.test(`${food?.name || ''} ${food?.brand || ''}`);
  }

  function tagsOf(food) {
    const cat = catText(food);
    const out = [];
    if (cat) {
      // Category first, and it is the only voice: a row's shelf is what it is.
      for (const def of TAG_DEFS) if (def.cat.test(cat)) out.push(def.key);
      return out;
    }
    // Untagged (store lookups and phone saves): names, with guards. A fish
    // word wins, and a sauce or a composite dish suppresses the meat tag.
    const text = `${food.name || ''} ${food.brand || ''}`;
    const fish = FISH_WORD_RE.test(text);
    const guarded = GUARD_RE.test(text);
    for (const def of TAG_DEFS) {
      if (!def.re.test(text)) continue;
      if (def.key === 'meat' && (fish || guarded)) continue;
      if (def.key === 'fish' && !fish) continue;
      out.push(def.key);
    }
    return out;
  }

  const DRINK_RE = /dryck|drink|beverage/i;
  const DRINK_NAME_RE = /\b(läsk|saft|juice|dryck|cola|pepsi|sprite|fanta|kaffe|te|öl|vin|cider|must|nektar|smoothie|kombucha|mjölk|havredryck|sojadryck)\b/i;

  /** A drink is the Dryck category, an ml unit, or (for an untagged row) a
   *  name that says so. Alcohol has its own chip and is excluded here.
   *  A category that is not Dryck wins over the name list: "Tonfisk i vatten"
   *  is Fish, not a beverage (user 2026-11-19). */
  function isBeverage(food) {
    if (isAlcohol(food)) return false;
    const cat = catText(food);
    if (DRINK_RE.test(cat)) return true;
    if (String(food?.unit || '').toLowerCase() === 'ml') return true;
    if (cat) return false;
    const name = String(food?.name || '').trim();
    if (/^vatten$/i.test(name)) return true;
    return DRINK_NAME_RE.test(name);
  }

  // Bought is orthogonal to the category chips: it narrows whatever category
  // is selected, so "Meat + Bought" is one click each. A row is bought when
  // its provenance says it came from a receipt or was made in the app; a
  // store lookup or a reference copy is a candidate, not a purchase.
  let boughtOnly = false;
  const PROVENANCE = new Set(['receipt', 'manual', 'web', '']);

  function isBought(food) {
    const app = String(food?.source_app || '').toLowerCase();
    return !app || PROVENANCE.has(app);
  }

  const FILTERS = [
    { key: 'food', label: 'foods.list.show_food', icon: 'restaurant' },
    { key: 'beverage', label: 'foods.list.show_beverage', icon: 'local_drink' },
    { key: 'alcohol', label: 'foods.list.tag_alcohol', icon: 'wine_bar' },
    ...TAG_DEFS,
  ];

  function matches(food, key) {
    if (key === 'food') return !isAlcohol(food) && !isBeverage(food);
    if (key === 'alcohol') return isAlcohol(food);
    if (key === 'beverage') return isBeverage(food);
    return tagsOf(food).includes(key);
  }

  // Sugar is deliberately not a column: the carb figure answers the same
  // question at a glance and the sugar value is still stored on the food.
  // The basis moved into the one note above the table, because every row is
  // on the same 100 basis and a repeated column buys nothing.
  const COLUMNS = [
    { key: 'name', label: 'foods.list.name', align: 'left' },
    { key: 'calories', label: 'foods.list.kcal', align: 'right' },
    { key: 'proteins', label: 'foods.list.protein', align: 'right' },
    { key: 'carbohydrates', label: 'foods.list.carbs', align: 'right' },
    { key: 'fat', label: 'foods.list.fat', align: 'right' },
    { key: 'package_g', label: 'foods.list.pack', align: 'right' },
    { key: 'price_100', label: 'foods.list.price_100', align: 'right' },
    { key: 'protein_sek', label: 'foods.list.protein_sek', align: 'right' },
    { key: 'category', label: 'foods.list.category', align: 'left' },
  ];

  function sortBy(key) {
    if (sortKey === key) sortDir = -sortDir;
    else {
      sortKey = key;
      sortDir = key === 'name' ? 1 : -1;
    }
  }

  function normable(food) {
    return MASS_UNITS.has(String(food.unit || 'g').toLowerCase());
  }

  function per100(food, id) {
    const raw = food.nutrition?.[id];
    if (raw == null || raw === '') return null;
    const value = Number(raw);
    if (!Number.isFinite(value)) return null;
    if (!normable(food)) return null;
    const portion = Number(food.portion) || 100;
    if (!(portion > 0)) return null;
    return (value * 100) / portion;
  }

  function price100(food) {
    const stored = Number(food.price_per_100g);
    if (Number.isFinite(stored) && stored > 0) return stored;
    return null;
  }

  /** Kronor per gram of protein, on the same 100 basis as the other columns.
   *  The inverse of the old P/SEK cell: (price per 100 g) / (protein per
   *  100 g), so it needs no package size and a 700 g tray compares with a
   *  250 g one. Lower is better, which is how a shelf price per kilo reads. */
  function kronorPerGramProtein(food) {
    const protein = per100(food, 'proteins');
    const price = price100(food);
    if (protein == null || price == null || price <= 0 || protein <= 0) return null;
    return price / protein;
  }

  // SEK per gram of protein, one decimal like the other money column
  // (user 2026-11-20, reversing P/SEK: lower is the better buy).
  function kronorPerProtein(value) {
    if (value == null) return '';
    return Number(value).toFixed(1).replace('.', ',');
  }

  // Macros are whole grams, rounded DOWN (user 2026-11-20: "round down to
  // whole grams (no decimals) on protein, carbs, fat"). 12.9 g reads 12 g.
  function macroGrams(value) {
    if (value == null) return '';
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    return String(Math.floor(n));
  }

  /** Bars rank a cell against the biggest value in its own column on the
   *  visible list, so each column compares the rows on screen (user
   *  2026-11-29: "make same kind of bars for the protein, carbs, fat
   *  columns"). Half a percent floor keeps a real row visible; a missing
   *  value draws nothing. */
  // The reduce is written out in each statement on purpose: a helper that
  // reads `sorted` inside its own body hides the dependency from Svelte's
  // compiler, so the reactive statement can run before `sorted` exists and
  // the Foods tab spins forever (2026-11-29, shipped in `846e9c2`).
  $: _maxKcal = sorted.reduce((m, f) => Math.max(m, per100(f, 'calories') ?? 0), 0);
  $: _maxPro  = sorted.reduce((m, f) => Math.max(m, per100(f, 'proteins') ?? 0), 0);
  $: _maxCarb = sorted.reduce((m, f) => Math.max(m, per100(f, 'carbohydrates') ?? 0), 0);
  $: _maxFat  = sorted.reduce((m, f) => Math.max(m, per100(f, 'fat') ?? 0), 0);
  function barPct(value, max) {
    if (!(Number(value) > 0) || !(max > 0)) return 0;
    return Math.max(1, Math.min(100, (value / max) * 100));
  }

  // Money in the per-100 column is one decimal (user 2026-11-20); the pack
  // price column was dropped 2026-11-22, so this is the only money column.
  function money1(value) {
    if (value == null) return '';
    return Number(value).toFixed(1).replace('.', ',');
  }

  function num(value, digits = 0) {
    if (value == null) return '';
    if (Number.isInteger(Number(value))) return String(Number(value));
    return Number(value).toFixed(digits).replace('.', ',');
  }

  function sortValue(food, key) {
    if (key === 'name') return String(food.name || '').toLowerCase();
    if (key === 'usage') return Number(food.usage_count) || 0;
    if (key === 'recent') return String(food.last_used_at || '');
    if (key === 'category') return catText(food).toLowerCase();
    if (key === 'package_g') return Number(food.package_weight_g) || -1;
    if (key === 'price_100') return price100(food) ?? -1;
    if (key === 'protein_sek') return kronorPerGramProtein(food) ?? -1;
    return per100(food, key) ?? -1;
  }

  // Two independent selectors. Food/Drink picks the kind, the four tags pick
  // a category *regardless of kind*: Alcohol lists every drink-tagged item
  // even with Drink off, and Meat/Veg/Snacks list their items even with Food
  // off. A row with no tag still follows the kind chip only.
  $: filtered = foods.filter((f) => matches(f, filter) && (!boughtOnly || isBought(f)));

  $: sorted = (() => {
    const rows = [...filtered];
    rows.sort((a, b) => {
      const va = sortValue(a, sortKey);
      const vb = sortValue(b, sortKey);
      if (typeof va === 'string' || typeof vb === 'string') {
        return String(va).localeCompare(String(vb), 'sv') * sortDir;
      }
      return (va - vb) * sortDir;
    });
    return rows;
  })();

  function activate(food) {
    if (manageMode) onManage(food);
    else if (pickMode) onSelect(food);
    else onPick(food);
  }
</script>

<div class="listview">
  <div class="listview-bar">
    {#each FILTERS as item}
      <button type="button" class="chip" class:on={filter === item.key}
        aria-pressed={filter === item.key}
        on:click={() => (filter = item.key)}>
        <span class="material-symbols-rounded chip-icon">{item.icon}</span>
        {$_(item.label)}
      </button>
    {/each}
    <button type="button" class="chip" class:on={boughtOnly}
      aria-pressed={boughtOnly}
      on:click={() => (boughtOnly = !boughtOnly)}
      title={$_('foods.list.bought_hint')}>
      <span class="material-symbols-rounded chip-icon">shopping_bag</span>
      {$_('foods.list.bought')}
    </button>
    <select class="sort-mode" value={$foodsSort} on:change={setSortMode}
      title={$_('foods.list.sort_mode')} aria-label={$_('foods.list.sort_mode')}>
      <option value="alpha">{$_('foods.list.sort_alpha')}</option>
      <option value="most">{$_('foods.list.sort_most')}</option>
      <option value="recent">{$_('foods.list.sort_recent')}</option>
    </select>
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
            <td colspan={COLUMNS.length}>{$_('foods.list.filters_empty')}</td>
          </tr>
        {/if}
        {#each sorted as food (food.id)}
          {@const _kcal = per100(food, 'calories')}
          {@const _pro = per100(food, 'proteins')}
          {@const _carb = per100(food, 'carbohydrates')}
          {@const _fat = per100(food, 'fat')}
          {@const _energy = _kcal == null ? null : Nutrition.displayEnergy(_kcal, $energyUnit)}
          {@const _marked = manageMode ? (food.id != null && manageSelected.has(food.id)) : selectedFoods.has(food)}
          <tr class="food-row" class:marked={_marked} tabindex="0"
            role="button"
            on:click={() => activate(food)}
            on:keydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(food); } }}>
            <td class="col-name">
              <span class="cell-name">
                {#if food.favorite}<span class="material-symbols-rounded fav">favorite</span>{/if}
                {food.name}
              </span>
              {#if food.brand || food._shared_by}
                <span class="cell-brand">
                  {food.brand || ''}{#if food.brand && food._shared_by} · {/if}{#if food._shared_by}by {food._shared_by}{/if}
                </span>
              {/if}
            </td>
            <td class="col-calories right bar-td" title={$_('foods.list.kcal_bar_hint')}>
              {#if _energy}
                <span class="bar-fill" style="width:{barPct(_kcal, _maxKcal)}%;--bar-color:var(--macro-calories)"></span>
                <span class="bar-val">{_energy.value.toLocaleString()}</span>
              {/if}
            </td>
            <td class="col-proteins right bar-td" title={$_('foods.list.kcal_bar_hint')}>
              {#if _pro > 0}
                <span class="bar-fill" style="width:{barPct(_pro, _maxPro)}%;--bar-color:var(--macro-protein)"></span>
              {/if}
              <span class="bar-val">{macroGrams(_pro)}</span>
            </td>
            <td class="col-carbohydrates right bar-td" title={$_('foods.list.kcal_bar_hint')}>
              {#if _carb > 0}
                <span class="bar-fill" style="width:{barPct(_carb, _maxCarb)}%;--bar-color:var(--macro-carbs)"></span>
              {/if}
              <span class="bar-val">{macroGrams(_carb)}</span>
            </td>
            <td class="col-fat right bar-td" title={$_('foods.list.kcal_bar_hint')}>
              {#if _fat > 0}
                <span class="bar-fill" style="width:{barPct(_fat, _maxFat)}%;--bar-color:var(--macro-fat)"></span>
              {/if}
              <span class="bar-val">{macroGrams(_fat)}</span>
            </td>
            <td class="col-package_g right">{food.package_weight_g ? `${num(food.package_weight_g, 0)} g` : ''}</td>
            <td class="col-price_100 right">{money1(price100(food))}</td>
            <td class="col-protein_sek right">{kronorPerProtein(kronorPerGramProtein(food))}</td>
            <td class="col-category">{catText(food)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<style>
  .listview { display: flex; flex-direction: column; gap: 8px; }
  .listview-scroll {
    overflow-x: auto;
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--surface-1);
  }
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
  .sort-mode {
    padding: 4px 8px;
    border-radius: var(--radius-full);
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-2);
    font-size: 12px;
    cursor: pointer;
  }
  .empty-row td { text-align: center; color: var(--text-3); padding: 18px 10px; }
  .food-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
    /* One padding source for header and cells, so a right-aligned value and
       its header share an edge (2026-11-22). Tighter than the first compact
       pass: the phone had plenty of air left. */
    --cell-x: 8px;
    --cell-y: 7px;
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
    padding: var(--cell-y) var(--cell-x);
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
    padding: var(--cell-y) var(--cell-x);
    vertical-align: top;
  }
  td.right {
    text-align: right;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .col-name { min-width: 171px; }
  .col-category {
    color: var(--text-2);
    max-width: 160px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Phone: the table scrolls sideways with the name pinned, so a row keeps
     its identity while the numbers slide. Hiding columns instead would hide
     the very numbers being compared. */
  @media (max-width: 719px) {
    .food-table { font-size: 12px; --cell-x: 5px; --cell-y: 6px; }
    .col-name { min-width: 135px; }
    /* Frozen column: tinted and shadowed so the names read as a fixed
       gutter, not as another value column that happens to stay put. The
       tint is the accent at low strength, so it works on both themes. */
    th.col-name, td.col-name {
      position: sticky;
      left: 0;
      z-index: 2;
      background: color-mix(in srgb, var(--accent) 8%, var(--surface-1));
      box-shadow: 1px 0 0 var(--border), 3px 0 8px -4px rgba(0, 0, 0, 0.35);
    }
    th.col-name { background: color-mix(in srgb, var(--accent) 14%, var(--surface-1)); }
    .chip { padding: 4px 9px; font-size: 11px; }
  }
  .cell-name { display: flex; align-items: center; gap: 4px; color: var(--text-1); }
  .cell-brand { display: block; font-size: 11px; color: var(--text-3); }
  .col-package_g { color: var(--text-2); white-space: nowrap; }
  /* Ranking bars: the fill is the cell's own background, full height and
     growing leftwards-to-rightwards from the left edge, so a column of rows
     reads densest-first at a glance (user 2026-11-29: "make the bars align
     left and build to the right"). Each column is tinted with its own macro
     colour and mixed against the page, not laid on opaque: on the dark theme
     a solid block behind the number would fight the text, at ~a third it
     reads as a bar and leaves the digits clean. */
  td.bar-td { position: relative; overflow: hidden; }
  .bar-fill {
    position: absolute; top: 0; bottom: 0; left: 0;
    background: color-mix(in srgb, var(--bar-color) 34%, transparent);
    box-shadow: inset -2px 0 0 color-mix(in srgb, var(--bar-color) 85%, transparent);
    pointer-events: none;
  }
  .bar-val { position: relative; }
  .fav { font-size: 13px; color: var(--accent); }
</style>
