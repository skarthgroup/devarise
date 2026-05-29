<script lang="ts">
  import type { OrderSource } from '../lib/orders/types'

  let {
    filter,
    onFilter,
  }: {
    filter: 'all' | OrderSource
    onFilter: (v: 'all' | OrderSource) => void
  } = $props()
</script>

<div class="head-title" role="group" aria-label="About trade data">
  <button
    type="button"
    class="head-info-btn"
    popovertarget="orders-page-desc"
    aria-label="About this page"
    title="About this page"
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  </button>
</div>

<div id="orders-page-desc" class="orders-desc-popover" popover="auto">
  <h2 class="orders-desc-popover__title">About Orders</h2>
  <p class="orders-desc-popover__p">
    Zerodha trades merged by order + execution second (avg price). Dhan rows stay one per trade.
    Position and P&amp;L use average cost per symbol.
    Sorting is always date first (IST), then time within the same day (IST). Changing the time column only reorders rows inside each day—it does not change the order of days.
    Data is loaded from Firestore when you click <strong>Apply</strong>. <strong>All</strong> reads both brokers; <strong>Dhan</strong> or <strong>Zerodha</strong> reads only that source. Symbol and date filters narrow rows in the browser after load.
  </p>
  <p class="orders-desc-popover__p orders-desc-popover__p--fees">
    Fee buckets follow Zerodha-style notes: IGST 18% on brokerage + exchange + SEBI + clearing + IPFT (not on STT/stamp). NSE cash exchange rate uses Zerodha’s published ₹3.07 per ₹1 lakh (not the older ₹3.25). IPFT is ₹0.0001 per ₹1 lakh turnover.
    Day totals can still differ from a contract note (BSE vs NSE, stamp state, rounding, or this view mixing Dhan and Zerodha). For Zerodha-only comparisons, set the broker filter and the segment control below.
  </p>
</div>

<div class="filters" role="group" aria-label="Filter by broker">
  <button type="button" class:active={filter === 'all'} onclick={() => onFilter('all')}>All</button>
  <button type="button" class:active={filter === 'dhan'} onclick={() => onFilter('dhan')}>Dhan</button>
  <button type="button" class:active={filter === 'zerodha'} onclick={() => onFilter('zerodha')}>
    Zerodha
  </button>
</div>
