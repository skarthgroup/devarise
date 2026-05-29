<script lang="ts">
  import type { VisibleSummary } from '../lib/orders/summaryTypes'
  import { formatInr } from '../lib/orders/format'

  let {
    summary,
    showChargeBreakdown,
    /** Period reports: estimated breakdown, total chg., trade & net per row. */
    showChargesAndNetPl,
    /** Order + symbol-period reports: trade P/L per symbol; footer uses imported charges from Firestore. */
    showOrderSymbolSummary,
    importedChargesTotal,
    chargesLoading,
  }: {
    summary: VisibleSummary
    showChargeBreakdown: boolean
    showChargesAndNetPl: boolean
    showOrderSymbolSummary: boolean
    importedChargesTotal: number | null
    chargesLoading: boolean
  } = $props()

  const breakdown = $derived(showChargesAndNetPl && showChargeBreakdown)

  function round2(n: number): number {
    return Math.round(n * 100) / 100
  }

  /** Net P/L using summed imported daily charges (same sign convention as report rebuilds). */
  const netPlTotalFromImported = $derived.by(() => {
    if (importedChargesTotal === null || chargesLoading) return null
    const tp = summary.totals.tradePl ?? 0
    return round2(tp + importedChargesTotal)
  })
</script>

<details class="visible-summary">
  <summary class="visible-summary__summary">
    Visible records summary
    <span class="visible-summary__badge">{summary.count}</span>
  </summary>
  <div class="visible-summary__body">
    {#if summary.count === 0}
      <p class="visible-summary__empty">No rows match the current filters.</p>
    {:else if showOrderSymbolSummary}
      <div class="table-wrap visible-summary__sym-wrap">
        <table class="orders visible-summary__sym">
          <caption class="visible-summary__caption">
            By symbol — trade P/L from visible order lines. Total row: imported daily charges from Firestore (<code
              class="visible-summary__code">trading-charges</code
            >) for the selected broker and IST date range (filters or span of visible trades).
          </caption>
          <thead>
            <tr>
              <th scope="col">Symbol</th>
              <th scope="col" title="Dhan, Zerodha, or both">Dhan / Zerodha</th>
              <th scope="col" class="num">Trade P / L</th>
              <th scope="col" class="num" title="Sum of net amounts from trading-charges (total row only)">Total chg. (imported)</th>
              <th scope="col" class="num" title="Trade P/L plus imported charges (total row only)">Net P / L</th>
            </tr>
          </thead>
          <tbody>
            {#each summary.symbolRows as symRow (symRow.symbol)}
              <tr>
                <td class="sym">{symRow.symbol}</td>
                <td>
                  <span
                    class="pill"
                    data-source={symRow.brokerLabel === 'Both'
                      ? 'mixed'
                      : symRow.brokerLabel === 'Dhan'
                        ? 'dhan'
                        : 'zerodha'}
                  >{symRow.brokerLabel}</span>
                </td>
                <td class="num mono">
                  {#if symRow.tradePl === null}
                    —
                  {:else}
                    <span class="pnl" data-sign={symRow.tradePl >= 0 ? 'pos' : 'neg'}>{formatInr(symRow.tradePl)}</span>
                  {/if}
                </td>
                <td class="num mono muted">—</td>
                <td class="num mono muted">—</td>
              </tr>
            {/each}
          </tbody>
          <tfoot>
            <tr class="visible-summary__total-row">
              <th scope="row" class="sym">Total</th>
              <td>—</td>
              <td class="num mono">
                {#if summary.totals.tradePl === null}
                  —
                {:else}
                  <span class="pnl" data-sign={summary.totals.tradePl >= 0 ? 'pos' : 'neg'}>{formatInr(summary.totals.tradePl)}</span>
                {/if}
              </td>
              <td class="num mono">
                {#if chargesLoading}
                  …
                {:else if importedChargesTotal !== null}
                  <span class="pnl" data-sign={importedChargesTotal >= 0 ? 'pos' : 'neg'}>{formatInr(importedChargesTotal)}</span>
                {:else}
                  —
                {/if}
              </td>
              <td class="num mono">
                {#if chargesLoading}
                  …
                {:else if netPlTotalFromImported !== null}
                  <span class="pnl" data-sign={netPlTotalFromImported >= 0 ? 'pos' : 'neg'}>{formatInr(netPlTotalFromImported)}</span>
                {:else}
                  —
                {/if}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    {:else}
      <!-- Period aggregate reports: no Symbol column; totals only (same numbers as full by-symbol rollup). -->
      <div class="table-wrap visible-summary__sym-wrap">
        <table class="orders visible-summary__sym visible-summary__sym--period-totals">
          <caption class="visible-summary__caption">
            {#if showChargesAndNetPl}
              Aggregate totals for visible order lines — estimated charges and trade P/L (not broken down by symbol)
            {:else}
              Visible rows — summary
            {/if}
          </caption>
          <thead>
            <tr>
              <th scope="col" title="Dhan, Zerodha, or both">Dhan / Zerodha</th>
              {#if breakdown}
                <th scope="col" class="num">Brokerage</th>
                <th scope="col" class="num">STT</th>
                <th scope="col" class="num" title="Exchange + SEBI + stamp duty + IPFT (est.)">Exch / reg.</th>
                <th scope="col" class="num">IGST</th>
              {/if}
              {#if showChargesAndNetPl}
                <th scope="col" class="num" title="Total estimated charges">Total chg.</th>
                <th scope="col" class="num">Trade P / L</th>
                <th scope="col" class="num" title="Trade P/L minus charges">Net P / L</th>
              {/if}
            </tr>
          </thead>
          <tbody>
            <tr class="visible-summary__total-row">
              <td title="Mixed sources in visible rows">—</td>
              {#if breakdown}
                <td class="num mono">{formatInr(summary.totals.brokerage)}</td>
                <td class="num mono">{formatInr(summary.totals.stt)}</td>
                <td class="num mono">{formatInr(summary.totals.exchReg)}</td>
                <td class="num mono">{formatInr(summary.totals.igst)}</td>
              {/if}
              {#if showChargesAndNetPl}
                <td class="num mono">{formatInr(summary.totals.totalChg)}</td>
                <td class="num mono">
                  {#if summary.totals.tradePl === null}
                    —
                  {:else}
                    <span class="pnl" data-sign={summary.totals.tradePl >= 0 ? 'pos' : 'neg'}>{formatInr(summary.totals.tradePl)}</span>
                  {/if}
                </td>
                <td class="num mono">
                  <span class="pnl" data-sign={summary.totals.netPl >= 0 ? 'pos' : 'neg'}>{formatInr(summary.totals.netPl)}</span>
                </td>
              {/if}
            </tr>
          </tbody>
        </table>
      </div>
    {/if}
  </div>
</details>

<style>
  .visible-summary__code {
    font-size: 0.88em;
    padding: 0.05em 0.3em;
    border-radius: 3px;
    background: var(--social-bg, #f4f4f5);
    border: 1px solid var(--border, #e4e4e7);
  }

  .muted {
    color: var(--text-muted, #71717a);
  }
</style>
