<script lang="ts">
  import type { DailyChargesBreakdown } from '../lib/charges/dailyChargesImport'
  import { formatDateFromKey, formatInr } from '../lib/orders/format'

  let {
    rows,
    dateSortDir,
    onDateSort,
  }: {
    rows: DailyChargesBreakdown[]
    dateSortDir: 'asc' | 'desc'
    onDateSort: () => void
  } = $props()
</script>

<div class="charges-table-wrap">
  <table class="orders orders--charges">
    <thead>
      <tr>
        <th scope="col" aria-sort={dateSortDir === 'asc' ? 'ascending' : 'descending'}>
          <button
            type="button"
            class="th-sort"
            onclick={onDateSort}
            title={dateSortDir === 'desc'
              ? 'Newest first. Click for oldest first.'
              : 'Oldest first. Click for newest first.'}
            aria-label={dateSortDir === 'desc'
              ? 'Sort days newest first. Click for oldest first.'
              : 'Sort days oldest first. Click for newest first.'}
          >
            Date (IST)
            <span class="sort-mark" aria-hidden="true">{dateSortDir === 'desc' ? '↓' : '↑'}</span>
          </button>
        </th>
        <th scope="col" class="num" title="Brokerage">Brokerage</th>
        <th scope="col" class="num" title="Exchange transaction charges">Exch.</th>
        <th scope="col" class="num" title="Clearing charges">Clearing</th>
        <th scope="col" class="num" title="Central GST">CGST</th>
        <th scope="col" class="num" title="State GST">SGST</th>
        <th scope="col" class="num" title="Integrated GST">IGST</th>
        <th scope="col" class="num" title="GST total (Dhan: GST column)">GST</th>
        <th scope="col" class="num" title="Securities transaction tax">STT</th>
        <th scope="col" class="num" title="SEBI fees">SEBI</th>
        <th scope="col" class="num" title="Stamp duty">Stamp</th>
        <th scope="col" class="num" title="Transaction charges (Dhan)">Txn</th>
        <th scope="col" class="num" title="Other charges (Dhan)">Other</th>
        <th scope="col" class="num" title="Sum of all levy columns in this row">Net</th>
      </tr>
    </thead>
    <tbody>
      {#each rows as row (row.date)}
        <tr>
          <td class="mono">{formatDateFromKey(row.date)}</td>
          <td class="num mono">{formatInr(row.brokerage)}</td>
          <td class="num mono">{formatInr(row.exchangeCharges)}</td>
          <td class="num mono">{formatInr(row.clearingCharges)}</td>
          <td class="num mono">{formatInr(row.cgst)}</td>
          <td class="num mono">{formatInr(row.sgst)}</td>
          <td class="num mono">{formatInr(row.igst)}</td>
          <td class="num mono">{formatInr(row.gstTotal)}</td>
          <td class="num mono">{formatInr(row.stt)}</td>
          <td class="num mono">{formatInr(row.sebi)}</td>
          <td class="num mono">{formatInr(row.stampDuty)}</td>
          <td class="num mono">{formatInr(row.txnCharges)}</td>
          <td class="num mono">{formatInr(row.otherCharges)}</td>
          <td class="num mono">
            <span class="pnl" data-sign={row.netAmount >= 0 ? 'pos' : 'neg'}>{formatInr(row.netAmount)}</span>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .charges-table-wrap {
    width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }

  .orders--charges {
    min-width: 72rem;
  }
</style>
