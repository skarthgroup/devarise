<script lang="ts">
  import type { EnrichedOrder } from '../lib/orders/types'
  import { formatDate, formatInr, formatPosition, formatQty, formatTime } from '../lib/orders/format'

  let {
    rows,
    dateSortDir,
    timeSortDir,
    onDateSort,
    onTimeSort,
  }: {
    rows: EnrichedOrder[]
    dateSortDir: 'asc' | 'desc'
    timeSortDir: 'asc' | 'desc'
    onDateSort: () => void
    onTimeSort: () => void
  } = $props()
</script>

<table class="orders">
  <thead>
    <tr>
      <th scope="col" aria-sort={dateSortDir === 'asc' ? 'ascending' : 'descending'}>
        <button
          type="button"
          class="th-sort"
          onclick={onDateSort}
          title={dateSortDir === 'desc'
            ? 'Days: newest first. Click to put oldest days first. (Time within each day follows the Time column.)'
            : 'Days: oldest first. Click to put newest days first.'}
          aria-label={dateSortDir === 'desc'
            ? 'Order days newest first. Click to order days oldest first.'
            : 'Order days oldest first. Click to order days newest first.'}
        >
          Date (IST)
          <span class="sort-mark" aria-hidden="true">{dateSortDir === 'desc' ? '↓' : '↑'}</span>
        </button>
      </th>
      <th scope="col" aria-sort={timeSortDir === 'asc' ? 'ascending' : 'descending'}>
        <button
          type="button"
          class="th-sort"
          onclick={onTimeSort}
          title={timeSortDir === 'desc'
            ? 'Within each day: latest time first. Click for earliest time first. Does not reorder days.'
            : 'Within each day: earliest time first. Click for latest time first. Does not reorder days.'}
          aria-label={timeSortDir === 'desc'
            ? 'Within each day, latest time first. Click for earliest time first.'
            : 'Within each day, earliest time first. Click for latest time first.'}
        >
          Time (IST)
          <span class="sort-mark" aria-hidden="true">{timeSortDir === 'desc' ? '↓' : '↑'}</span>
        </button>
      </th>
      <th scope="col">Source</th>
      <th scope="col">Symbol</th>
      <th scope="col">Side</th>
      <th scope="col" class="num">Qty</th>
      <th scope="col" class="num">Avg price</th>
      <th scope="col" class="num">Position</th>
      <th scope="col">Order type</th>
      <th scope="col" class="num" title="Realized P/L from the trade (average cost)">Trade P / L</th>
    </tr>
  </thead>
  <tbody>
    {#each rows as row (row.id)}
      <tr>
        <td class="mono">{formatDate(row.at)}</td>
        <td class="mono time-cell">{formatTime(row.at)}</td>
        <td><span class="pill" data-source={row.source}>{row.source}</span></td>
        <td class="sym">{row.symbol}</td>
        <td>
          <span class="side" data-side={row.side}>{row.side}</span>
        </td>
        <td class="num mono">{formatQty(row.quantity)}</td>
        <td class="num mono">{formatInr(row.avgPrice)}</td>
        <td class="num mono pos" data-sign={row.position === 0 ? 'zero' : row.position > 0 ? 'long' : 'short'}>
          {formatPosition(row.position)}
        </td>
        <td>
          <span class="otype">{row.orderType}</span>
        </td>
        <td class="num mono">
          {#if row.profitLoss === null}
            —
          {:else}
            <span class="pnl" data-sign={row.profitLoss >= 0 ? 'pos' : 'neg'}>{formatInr(row.profitLoss)}</span>
          {/if}
        </td>
      </tr>
    {/each}
  </tbody>
</table>
