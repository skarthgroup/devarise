<script lang="ts">
  import type { DateBucketRow } from '../lib/orders/summaryTypes'
  import { formatDateFromKey, formatInr } from '../lib/orders/format'

  let {
    rows,
    showChargeBreakdown,
    dateSortDir,
    onDateSort,
    periodHeader = 'Date (IST)',
    formatPeriodKey = formatDateFromKey,
  }: {
    rows: DateBucketRow[]
    showChargeBreakdown: boolean
    dateSortDir: 'asc' | 'desc'
    onDateSort: () => void
    periodHeader?: string
    formatPeriodKey?: (periodKey: string) => string
  } = $props()
</script>

<table class="orders orders--by-date">
  <thead>
    <tr>
      <th scope="col" aria-sort={dateSortDir === 'asc' ? 'ascending' : 'descending'}>
        <button
          type="button"
          class="th-sort"
          onclick={onDateSort}
          title={dateSortDir === 'desc'
            ? 'Calendar days: newest first. Click for oldest first.'
            : 'Calendar days: oldest first. Click for newest first.'}
          aria-label={dateSortDir === 'desc'
            ? 'Sort days newest first. Click for oldest first.'
            : 'Sort days oldest first. Click for newest first.'}
        >
          {periodHeader}
          <span class="sort-mark" aria-hidden="true">{dateSortDir === 'desc' ? '↓' : '↑'}</span>
        </button>
      </th>
      <th scope="col" class="num" title="Orders in this period">Orders</th>
      <th scope="col" title="Line counts by broker">Dhan / Zerodha</th>
      <th scope="col" class="num" title="Distinct symbols traded that day">Symbols</th>
      <th scope="col" class="num" title="Sum of |qty × avg price| for visible lines that day">Turnover</th>
      {#if showChargeBreakdown}
        <th scope="col" class="num" title="Brokerage (est.)">Brokerage</th>
        <th scope="col" class="num" title="Securities transaction tax (est.)">STT</th>
        <th scope="col" class="num" title="Exchange + SEBI + stamp duty + IPFT (est.)">Exch / reg.</th>
        <th scope="col" class="num" title="Integrated GST (est.)">IGST</th>
      {/if}
      <th scope="col" class="num" title="Imported daily charges from trading-charges when synced for that period; otherwise estimated charges">Total chg.</th>
      <th scope="col" class="num" title="Sum of realized trade P/L that day">Trade P / L</th>
      <th scope="col" class="num" title="Trade P/L minus charges (day)">Net P / L</th>
    </tr>
  </thead>
  <tbody>
    {#each rows as dr (dr.dateKey)}
      <tr>
        <td class="mono">{formatPeriodKey(dr.dateKey)}</td>
        <td class="num mono">{dr.lineCount}</td>
        <td class="mono">{dr.dhanCount} / {dr.zerodhaCount}</td>
        <td class="num mono">{dr.uniqueSymbols}</td>
        <td class="num mono">{formatInr(dr.turnover)}</td>
        {#if showChargeBreakdown}
          <td class="num mono">{formatInr(dr.brokerage)}</td>
          <td class="num mono">{formatInr(dr.stt)}</td>
          <td class="num mono">{formatInr(dr.exchReg)}</td>
          <td class="num mono">{formatInr(dr.igst)}</td>
        {/if}
        <td class="num mono chg-total">{formatInr(dr.totalChg)}</td>
        <td class="num mono">
          {#if dr.tradePl === null}
            —
          {:else}
            <span class="pnl" data-sign={dr.tradePl >= 0 ? 'pos' : 'neg'}>{formatInr(dr.tradePl)}</span>
          {/if}
        </td>
        <td class="num mono">
          <span class="pnl" data-sign={dr.netPl >= 0 ? 'pos' : 'neg'}>{formatInr(dr.netPl)}</span>
        </td>
      </tr>
    {/each}
  </tbody>
</table>
