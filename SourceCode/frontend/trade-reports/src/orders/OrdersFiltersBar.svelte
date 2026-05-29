<script lang="ts">
  import type { EquitySegment } from '../lib/charges/types'
  import type { ReportViewMode } from '../lib/orders/reportViewModes'

  let {
    hasExtraFilters,
    onClearExtra,
    onApply,
    applyLoading = false,
    rowViewMode = $bindable<ReportViewMode>('order'),
    symbolFilter = $bindable(''),
    dateFrom = $bindable(''),
    dateTo = $bindable(''),
    zerodhaEquityMode = $bindable<EquitySegment>('intraday'),
    showChargeBreakdown = $bindable(false),
    showChargeEstimateControls = true,
    symbolOptions,
  }: {
    hasExtraFilters: boolean
    onClearExtra: () => void
    onApply: () => void
    applyLoading?: boolean
    rowViewMode?: ReportViewMode
    symbolFilter?: string
    dateFrom?: string
    dateTo?: string
    zerodhaEquityMode?: EquitySegment
    showChargeBreakdown?: boolean
    showChargeEstimateControls?: boolean
    symbolOptions: string[]
  } = $props()
</script>

<div class="field-filters" role="search" aria-label="Filter by symbol and date">
  <div class="field-filters__main">
    <label class="field">
      <span class="field-label">Report</span>
      <select
        class="field-input field-select"
        bind:value={rowViewMode}
        aria-label="Report type"
      >
        <option value="order">Order</option>
        <option value="daily">Daily</option>
        <option value="month">Month</option>
        <option value="quarter">Quarter</option>
        <option value="year">Year</option>
        <option value="allTime">All time</option>
        <option value="dailySymbol">Daily symbol</option>
        <option value="monthlySymbol">Monthly symbol</option>
        <option value="quarterlySymbol">Quarterly symbol</option>
        <option value="yearlySymbol">Yearly symbol</option>
        <option value="allTimeSymbol">All time symbol</option>
      </select>
    </label>
    <label class="field">
      <span class="field-label">Symbol</span>
      <input
        type="search"
        class="field-input"
        placeholder="Contains…"
        bind:value={symbolFilter}
        list="order-symbol-options"
        autocomplete="off"
      />
    </label>
    <label class="field">
      <span class="field-label">From (IST)</span>
      <input type="date" class="field-input" bind:value={dateFrom} />
    </label>
    <label class="field">
      <span class="field-label">To (IST)</span>
      <input type="date" class="field-input" bind:value={dateTo} />
    </label>
    {#if showChargeEstimateControls}
      <div class="zerodha-charge-mode" role="group" aria-label="Zerodha equity segment for charge estimates">
        <span class="field-label">Zerodha fee segment</span>
        <div class="seg-btns">
          <button
            type="button"
            class:active={zerodhaEquityMode === 'intraday'}
            onclick={() => (zerodhaEquityMode = 'intraday')}
          >
            Intraday
          </button>
          <button
            type="button"
            class:active={zerodhaEquityMode === 'delivery'}
            onclick={() => (zerodhaEquityMode = 'delivery')}
          >
            Delivery
          </button>
        </div>
      </div>
      <div class="charge-breakdown-field">
        <span class="field-label" id="charge-breakdown-label">Trading charge breakdown</span>
        <button
          type="button"
          class="switch-toggle"
          role="switch"
          aria-checked={showChargeBreakdown}
          aria-labelledby="charge-breakdown-label"
          onclick={() => (showChargeBreakdown = !showChargeBreakdown)}
        >
          <span class="switch-toggle__thumb"></span>
        </button>
      </div>
    {/if}
  </div>
  <div class="field-filters__apply">
    <button
      type="button"
      class="btn-filter-clear"
      onclick={onClearExtra}
      disabled={!hasExtraFilters}
      title="Reset symbol and date filters"
      aria-label="Reset symbol and date filters"
    >
      Reset
    </button>
    <button
      type="button"
      class="btn-apply-load"
      onclick={onApply}
      disabled={applyLoading}
      aria-busy={applyLoading}
    >
      {applyLoading ? 'Loading…' : 'Apply'}
    </button>
  </div>
</div>

<datalist id="order-symbol-options">
  {#each symbolOptions as sym (sym)}
    <option value={sym}></option>
  {/each}
</datalist>
