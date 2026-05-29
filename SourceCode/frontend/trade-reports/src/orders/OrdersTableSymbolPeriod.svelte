<script lang="ts">
  import type { SymbolPeriodRow } from '../lib/orders/summaryTypes'
  import { formatInr } from '../lib/orders/format'

  let {
    rows,
    dateSortDir,
    onDateSort,
    periodHeader,
    formatPeriodKey,
  }: {
    rows: SymbolPeriodRow[]
    dateSortDir: 'asc' | 'desc'
    onDateSort: () => void
    periodHeader: string
    formatPeriodKey: (periodKey: string) => string
  } = $props()
</script>

<table class="orders orders--by-date orders--symbol-period">
  <thead>
    <tr>
      <th scope="col" aria-sort={dateSortDir === 'asc' ? 'ascending' : 'descending'}>
        <button
          type="button"
          class="th-sort"
          onclick={onDateSort}
          title={dateSortDir === 'desc'
            ? 'Newest period first. Click for oldest first.'
            : 'Oldest period first. Click for newest first.'}
          aria-label="Sort by period"
        >
          {periodHeader}
          <span class="sort-mark" aria-hidden="true">{dateSortDir === 'desc' ? '↓' : '↑'}</span>
        </button>
      </th>
      <th scope="col">Symbol</th>
      <th scope="col" class="num" title="Orders in this period for this symbol">Orders</th>
      <th scope="col" title="Line counts by broker">Dhan / Zerodha</th>
      <th scope="col" class="num" title="Sum of |qty × avg price|">Turnover</th>
      <th scope="col" class="num" title="Sum of realized trade P/L">Trade P / L</th>
    </tr>
  </thead>
  <tbody>
    {#each rows as dr (`${dr.periodKey}::${dr.symbol}`)}
      <tr>
        <td class="mono">{formatPeriodKey(dr.periodKey)}</td>
        <td class="sym">{dr.symbol}</td>
        <td class="num mono">{dr.lineCount}</td>
        <td class="mono">{dr.dhanCount} / {dr.zerodhaCount}</td>
        <td class="num mono">{formatInr(dr.turnover)}</td>
        <td class="num mono">
          {#if dr.tradePl === null}
            —
          {:else}
            <span class="pnl" data-sign={dr.tradePl >= 0 ? 'pos' : 'neg'}>{formatInr(dr.tradePl)}</span>
          {/if}
        </td>
      </tr>
    {/each}
  </tbody>
</table>
