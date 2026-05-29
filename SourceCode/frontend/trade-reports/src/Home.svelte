<script lang="ts">
  import type { EquitySegment } from './lib/charges/types'
  import { calendarDateIST } from './lib/datetime/istCalendar'
  import { downloadHomeExcel } from './lib/home/downloadHomeExcel'
  import { buildHomeAggregatePeriodRows, buildHomeAggregateSymbolRows } from './lib/home/homeReportRows'
  import { sumImportedTradingChargesForHome } from './lib/home/homeTradingCharges'
  import { computeVisibleSummary } from './lib/orders/computeVisibleSummary'
  import { compareEnrichedOrdersByDateThenTime } from './lib/orders/enrichedOrderSort'
  import { formatReportPeriodLabel } from './lib/orders/format'
  import { loadOrdersFromFirestore } from './lib/orders/firestoreOrders'
  import { loadConsolidatedReportRows, loadSymbolReportRows } from './lib/reports/firestoreReportsLoad'
  import {
    homeFilterToReportBroker,
    isPeriodReportMode,
    isSymbolPeriodReportMode,
    reportPeriodColumnTitle,
    reportViewModeToFirestoreGranularity,
    reportViewModeToPeriodBucket,
    type ReportViewMode,
  } from './lib/orders/reportViewModes'
  import type { DateBucketRow, SymbolPeriodRow } from './lib/orders/summaryTypes'
  import type { EnrichedOrder, OrderSource } from './lib/orders/types'
  import OrdersFiltersBar from './orders/OrdersFiltersBar.svelte'
  import OrdersHeader from './orders/OrdersHeader.svelte'
  import OrdersTableByDate from './orders/OrdersTableByDate.svelte'
  import OrdersTableOrder from './orders/OrdersTableOrder.svelte'
  import OrdersTableSymbolPeriod from './orders/OrdersTableSymbolPeriod.svelte'
  import TablePagination from './orders/TablePagination.svelte'
  import VisibleRecordsSummary from './orders/VisibleRecordsSummary.svelte'

  let orders = $state<EnrichedOrder[]>([])
  let tablePage = $state(1)
  let tablePageSize = $state(25)
  let loading = $state(false)
  let error = $state<string | null>(null)
  /** Set after a successful Apply so we know data was loaded at least once. */
  let loadedBroker = $state<'all' | OrderSource | null>(null)
  let filter = $state<'all' | OrderSource>('all')
  let symbolFilter = $state('')
  let dateFrom = $state('')
  let dateTo = $state('')
  let zerodhaEquityMode = $state<EquitySegment>('intraday')
  let showChargeBreakdown = $state(false)
  let rowViewMode = $state<ReportViewMode>('order')

  /** Rollups from `reportsConsolidated` / `reportsSymbol` (Import sync). */
  let firestorePeriodRows = $state<DateBucketRow[]>([])
  let firestoreSymbolRows = $state<SymbolPeriodRow[]>([])
  let reportsLoading = $state(false)
  let reportsError = $state<string | null>(null)
  let reportFetchGen = 0

  /** Sum of `trading-charges` netAmount for Order / symbol-period summary footer. */
  let importedChargesTotal = $state<number | null>(null)
  let chargesLoading = $state(false)
  let chargesFetchGen = 0

  const visible = $derived.by(() => {
    let rows = filter === 'all' ? orders : orders.filter((o) => o.source === filter)
    const sym = symbolFilter.trim().toLowerCase()
    if (sym) rows = rows.filter((o) => o.symbol.toLowerCase().includes(sym))
    if (dateFrom) rows = rows.filter((o) => calendarDateIST(o.at) >= dateFrom)
    if (dateTo) rows = rows.filter((o) => calendarDateIST(o.at) <= dateTo)
    return rows
  })

  let dateSortDir = $state<'asc' | 'desc'>('desc')
  let timeSortDir = $state<'asc' | 'desc'>('desc')

  const displayRows = $derived.by(() => {
    const rows = [...visible]
    rows.sort((a, b) => compareEnrichedOrdersByDateThenTime(a, b, dateSortDir, timeSortDir))
    return rows
  })

  const reportPeriodBucket = $derived(reportViewModeToPeriodBucket(rowViewMode))
  const firestoreGranularity = $derived(reportViewModeToFirestoreGranularity(rowViewMode))

  const aggregatePeriodRows = $derived.by(() =>
    buildHomeAggregatePeriodRows({
      rowViewMode,
      reportPeriodBucket,
      firestoreGranularity,
      dateSortDir,
      dateFrom,
      dateTo,
      firestorePeriodRows,
    }),
  )

  const aggregateSymbolRows = $derived.by(() =>
    buildHomeAggregateSymbolRows({
      rowViewMode,
      reportPeriodBucket,
      firestoreGranularity,
      dateSortDir,
      symbolFilter,
      dateFrom,
      dateTo,
      firestoreSymbolRows,
    }),
  )

  const mainTableTotal = $derived(
    rowViewMode === 'order'
      ? displayRows.length
      : isSymbolPeriodReportMode(rowViewMode)
        ? aggregateSymbolRows.length
        : aggregatePeriodRows.length,
  )

  const paginatedOrderRows = $derived.by(() => {
    const start = (tablePage - 1) * tablePageSize
    return displayRows.slice(start, start + tablePageSize)
  })

  const paginatedPeriodRows = $derived.by(() => {
    const start = (tablePage - 1) * tablePageSize
    return aggregatePeriodRows.slice(start, start + tablePageSize)
  })

  const paginatedSymbolRows = $derived.by(() => {
    const start = (tablePage - 1) * tablePageSize
    return aggregateSymbolRows.slice(start, start + tablePageSize)
  })

  $effect(() => {
    symbolFilter
    dateFrom
    dateTo
    filter
    rowViewMode
    tablePage = 1
  })

  function clickDateSort(): void {
    dateSortDir = dateSortDir === 'asc' ? 'desc' : 'asc'
  }

  function clickTimeSort(): void {
    timeSortDir = timeSortDir === 'asc' ? 'desc' : 'asc'
  }

  const symbolOptions = $derived.by(() => {
    const set = new Set<string>()
    for (const o of orders) set.add(o.symbol)
    return [...set].sort((a, b) => a.localeCompare(b))
  })

  const hasExtraFilters = $derived(
    symbolFilter.trim() !== '' || dateFrom !== '' || dateTo !== '',
  )

  function clearExtraFilters(): void {
    symbolFilter = ''
    dateFrom = ''
    dateTo = ''
  }

  const visibleSummary = $derived.by(() => computeVisibleSummary(visible, zerodhaEquityMode))

  /** Period aggregate reports (daily … all time): charges + net P/L in summary and main table. Order / symbol reports: not shown. */
  const showChargeAndNetAggregates = $derived(isPeriodReportMode(rowViewMode))

  /** Order + symbol-period reports: visible summary with trade P/L and Firestore imported charges in footer. */
  const showOrderSymbolSummary = $derived(
    rowViewMode === 'order' || isSymbolPeriodReportMode(rowViewMode),
  )

  /** Same conditions as VisibleRecordsSummary — second Excel sheet when present. */
  const excelSummaryExport = $derived.by(() => {
    if (
      orders.length === 0 ||
      error !== null ||
      visible.length === 0 ||
      !(showChargeAndNetAggregates || showOrderSymbolSummary)
    ) {
      return undefined
    }
    if (showOrderSymbolSummary) {
      return {
        kind: 'bySymbol' as const,
        summary: visibleSummary,
        importedChargesTotal,
      }
    }
    return {
      kind: 'periodTotals' as const,
      summary: visibleSummary,
      showChargeBreakdown,
    }
  })

  const hasLoaded = $derived(loadedBroker !== null)

  $effect(() => {
    const mode = rowViewMode
    const brokerSel = filter
    const loaded = loadedBroker
    if (!hasLoaded || loaded === null || loaded !== brokerSel) {
      return
    }
    if (mode === 'order') {
      reportsLoading = false
      reportsError = null
      firestorePeriodRows = []
      firestoreSymbolRows = []
      return
    }
    const g = reportViewModeToFirestoreGranularity(mode)
    if (g === null) {
      reportsLoading = false
      reportsError = null
      return
    }

    const id = ++reportFetchGen
    reportsLoading = true
    reportsError = null
    firestorePeriodRows = []
    firestoreSymbolRows = []
    const broker = homeFilterToReportBroker(loaded)

    ;(async () => {
      try {
        if (isSymbolPeriodReportMode(mode)) {
          const rows = await loadSymbolReportRows(g, broker)
          if (id !== reportFetchGen) return
          firestoreSymbolRows = rows
        } else {
          const rows = await loadConsolidatedReportRows(g, broker)
          if (id !== reportFetchGen) return
          firestorePeriodRows = rows
        }
      } catch (e: unknown) {
        if (id !== reportFetchGen) return
        reportsError = e instanceof Error ? e.message : String(e)
        firestorePeriodRows = []
        firestoreSymbolRows = []
      } finally {
        if (id !== reportFetchGen) return
        reportsLoading = false
      }
    })()
  })

  $effect(() => {
    const orderOrSym = rowViewMode === 'order' || isSymbolPeriodReportMode(rowViewMode)
    const loaded = loadedBroker
    const brokerSel = filter
    if (!hasLoaded || loaded === null || loaded !== brokerSel || !orderOrSym || visible.length === 0) {
      importedChargesTotal = null
      chargesLoading = false
      return
    }

    const id = ++chargesFetchGen
    chargesLoading = true
    importedChargesTotal = null

    ;(async () => {
      try {
        const sum = await sumImportedTradingChargesForHome(brokerSel, dateFrom, dateTo, visible)
        if (id !== chargesFetchGen) return
        importedChargesTotal = sum
      } catch {
        if (id !== chargesFetchGen) return
        importedChargesTotal = 0
      } finally {
        if (id !== chargesFetchGen) return
        chargesLoading = false
      }
    })()
  })

  /** Incremented so overlapping Apply clicks are ignored. */
  let loadGen = 0

  async function applyLoad(): Promise<void> {
    const broker = filter
    const id = ++loadGen
    loading = true
    error = null
    orders = []

    try {
      const rows = await loadOrdersFromFirestore(broker)
      if (id !== loadGen) return
      orders = rows
      loadedBroker = broker
    } catch (e: unknown) {
      if (id !== loadGen) return
      error = e instanceof Error ? e.message : String(e)
    } finally {
      if (id === loadGen) loading = false
    }
  }

  const pendingBrokerReload = $derived(
    loadedBroker !== null && filter !== loadedBroker,
  )

  function clickDownloadExcel(): void {
    const summary = excelSummaryExport
    if (rowViewMode === 'order') {
      downloadHomeExcel({ mode: 'order', rows: displayRows, fileStem: rowViewMode, summary })
      return
    }
    const bucket = reportPeriodBucket
    if (!bucket) return
    if (isSymbolPeriodReportMode(rowViewMode)) {
      downloadHomeExcel({
        mode: 'symbolPeriod',
        rows: aggregateSymbolRows,
        formatPeriodKey: (k) => formatReportPeriodLabel(k, bucket),
        fileStem: rowViewMode,
        summary,
      })
      return
    }
    downloadHomeExcel({
      mode: 'period',
      rows: aggregatePeriodRows,
      formatPeriodKey: (k) => formatReportPeriodLabel(k, bucket),
      fileStem: rowViewMode,
      summary,
    })
  }
</script>

<div class="orders-page fluid">
  <header class="head">
    <OrdersHeader filter={filter} onFilter={(v) => (filter = v)} />

    <OrdersFiltersBar
      bind:rowViewMode
      bind:symbolFilter
      bind:dateFrom
      bind:dateTo
      bind:zerodhaEquityMode
      bind:showChargeBreakdown
      showChargeEstimateControls={showChargeAndNetAggregates}
      hasExtraFilters={hasExtraFilters}
      onClearExtra={clearExtraFilters}
      onApply={applyLoad}
      applyLoading={loading}
      symbolOptions={symbolOptions}
    />

    {#if pendingBrokerReload}
      <p class="status hint" role="status">Broker selection changed — click Apply to load data for the new broker.</p>
    {/if}

    {#if orders.length > 0 && !error && visible.length > 0 && (showChargeAndNetAggregates || showOrderSymbolSummary)}
      <VisibleRecordsSummary
        summary={visibleSummary}
        showChargeBreakdown={showChargeBreakdown && showChargeAndNetAggregates}
        showChargesAndNetPl={showChargeAndNetAggregates}
        showOrderSymbolSummary={showOrderSymbolSummary}
        importedChargesTotal={importedChargesTotal}
        chargesLoading={chargesLoading}
      />
    {/if}
  </header>

  {#if loading}
    <p class="status">Loading orders…</p>
  {:else if error}
    <p class="status err" role="alert">{error}</p>
    <p class="status hint">Adjust filters if needed and click Apply to retry.</p>
  {:else if !hasLoaded}
    <p class="status">Choose your filters (broker above, symbol and dates as needed), then click <strong>Apply</strong> to load orders from the database.</p>
  {:else if orders.length === 0}
    <p class="status">No order lines in the selected broker export.</p>
  {:else if rowViewMode === 'order' && visible.length === 0}
    <p class="status">No orders match your filters.</p>
    {#if hasExtraFilters}
      <p class="status hint">
        <button type="button" class="link-btn" onclick={clearExtraFilters}>Clear symbol &amp; date filters</button>
      </p>
    {/if}
  {:else if rowViewMode !== 'order' && reportsLoading}
    <p class="status">Loading reports from Firestore…</p>
  {:else if rowViewMode !== 'order' && reportsError}
    <p class="status err" role="alert">{reportsError}</p>
  {:else if rowViewMode !== 'order' && visible.length === 0 && (reportPeriodBucket === 'allTime' || (isPeriodReportMode(rowViewMode) && symbolFilter.trim() !== ''))}
    <p class="status">No orders match your filters.</p>
    {#if hasExtraFilters}
      <p class="status hint">
        <button type="button" class="link-btn" onclick={clearExtraFilters}>Clear symbol &amp; date filters</button>
      </p>
    {/if}
  {:else if rowViewMode !== 'order' && mainTableTotal === 0}
    <p class="status">No data for this report in Firestore. Rebuild reports from the Import page (sync to Firestore).</p>
  {:else}
    <div class="table-toolbar">
      <button type="button" class="btn-excel-export" onclick={clickDownloadExcel}>
        Download Excel
      </button>
      <span class="table-toolbar__hint">
        Exports all filtered table rows (not only this page). When the summary panel is shown above, a second sheet
        <strong>Summary</strong> is included.
      </span>
    </div>
    <div class="table-with-pager">
      <div class="table-wrap">
        {#if rowViewMode === 'order'}
          <OrdersTableOrder
            rows={paginatedOrderRows}
            dateSortDir={dateSortDir}
            timeSortDir={timeSortDir}
            onDateSort={clickDateSort}
            onTimeSort={clickTimeSort}
          />
        {:else if isSymbolPeriodReportMode(rowViewMode) && reportPeriodBucket}
          <OrdersTableSymbolPeriod
            rows={paginatedSymbolRows}
            dateSortDir={dateSortDir}
            onDateSort={clickDateSort}
            periodHeader={reportPeriodColumnTitle(rowViewMode)}
            formatPeriodKey={(k) => formatReportPeriodLabel(k, reportPeriodBucket)}
          />
        {:else if reportPeriodBucket}
          <OrdersTableByDate
            rows={paginatedPeriodRows}
            showChargeBreakdown={showChargeBreakdown && showChargeAndNetAggregates}
            dateSortDir={dateSortDir}
            onDateSort={clickDateSort}
            periodHeader={reportPeriodColumnTitle(rowViewMode)}
            formatPeriodKey={(k) => formatReportPeriodLabel(k, reportPeriodBucket)}
          />
        {/if}
      </div>
      <TablePagination bind:page={tablePage} bind:pageSize={tablePageSize} totalItems={mainTableTotal} idPrefix="main" />
    </div>
    <p class="foot">
      {#if rowViewMode === 'order'}
        {mainTableTotal} order line(s) match filters · {orders.length} loaded
      {:else if isSymbolPeriodReportMode(rowViewMode)}
        {mainTableTotal} symbol-period row(s) · {visible.length} order line(s) · {orders.length} loaded
      {:else}
        {mainTableTotal} period row(s) · {visible.length} order line(s) · {orders.length} loaded
      {/if}
    </p>
  {/if}
</div>

<style>
  @import './orders/orders-shared.css';

  .table-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.65rem 1rem;
    margin-bottom: 0.75rem;
  }

  .table-toolbar__hint {
    font-size: 0.85rem;
    color: var(--text-muted, #71717a);
  }

  .btn-excel-export {
    font: inherit;
    font-weight: 600;
    font-size: 0.9rem;
    padding: 0.45rem 1rem;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text-h);
    cursor: pointer;
    white-space: nowrap;
  }

  .btn-excel-export:hover {
    border-color: var(--accent-border);
    background: var(--accent-bg);
  }

  .btn-excel-export:focus-visible {
    outline: 2px solid var(--accent-border);
    outline-offset: 2px;
  }
</style>
