<script lang="ts">
  import { parseChargesWorkbook, type DailyChargesBreakdown } from '../lib/charges/dailyChargesImport'
  import {
    formatImportSyncPermissionHint,
    syncChargesImportToFirestore,
    syncTradeImportToFirestore,
  } from '../lib/pages/importFirestoreSync'
  import { enrichFromBuffers } from '../lib/orders/load'
  import { compareEnrichedOrdersByDateThenTime } from '../lib/orders/enrichedOrderSort'
  import type { EnrichedOrder, OrderSource } from '../lib/orders/types'
  import ChargesDailyTable from '../orders/ChargesDailyTable.svelte'
  import OrdersTableOrder from '../orders/OrdersTableOrder.svelte'
  import TablePagination from '../orders/TablePagination.svelte'

  type Broker = 'dhan' | 'zerodha'
  type DataType = 'trade' | 'charges'

  let broker = $state<Broker>('dhan')
  let dataType = $state<DataType>('trade')
  let fileInput: HTMLInputElement | null = $state(null)
  let selectedFileName = $state<string | null>(null)

  let orders = $state<EnrichedOrder[]>([])
  let chargeRows = $state<DailyChargesBreakdown[]>([])
  /** Which data type the last successful Import produced (so switching the dropdown can show a hint). */
  let lastSuccessfulImport = $state<DataType | null>(null)
  let tablePage = $state(1)
  let tablePageSize = $state(25)
  let loading = $state(false)
  let error = $state<string | null>(null)
  let hasImported = $state(false)
  let syncing = $state(false)
  let syncMessage = $state<string | null>(null)
  let syncError = $state<string | null>(null)

  let dateSortDir = $state<'asc' | 'desc'>('desc')
  let timeSortDir = $state<'asc' | 'desc'>('desc')

  const displayRows = $derived.by(() => {
    const rows = [...orders]
    rows.sort((a, b) => compareEnrichedOrdersByDateThenTime(a, b, dateSortDir, timeSortDir))
    return rows
  })

  const paginatedOrderRows = $derived.by(() => {
    const start = (tablePage - 1) * tablePageSize
    return displayRows.slice(start, start + tablePageSize)
  })

  const displayChargeRows = $derived.by(() => {
    const rows = [...chargeRows]
    rows.sort((a, b) => {
      const c = a.date.localeCompare(b.date)
      return dateSortDir === 'asc' ? c : -c
    })
    return rows
  })

  const paginatedChargeRows = $derived.by(() => {
    const start = (tablePage - 1) * tablePageSize
    return displayChargeRows.slice(start, start + tablePageSize)
  })

  const importTypeMismatch = $derived(
    hasImported && lastSuccessfulImport !== null && lastSuccessfulImport !== dataType,
  )

  const canSyncToFirestore = $derived(
    (lastSuccessfulImport === 'trade' && orders.length > 0) ||
      (lastSuccessfulImport === 'charges' && chargeRows.length > 0),
  )

  $effect(() => {
    orders
    chargeRows
    tablePage = 1
  })

  function clickDateSort(): void {
    dateSortDir = dateSortDir === 'asc' ? 'desc' : 'asc'
  }

  function clickTimeSort(): void {
    timeSortDir = timeSortDir === 'asc' ? 'desc' : 'asc'
  }

  function onFileChange(e: Event): void {
    const input = e.currentTarget as HTMLInputElement
    const f = input.files?.[0]
    selectedFileName = f?.name ?? null
    error = null
    syncMessage = null
    syncError = null
    hasImported = false
    orders = []
    chargeRows = []
    lastSuccessfulImport = null
  }

  function clearFile(): void {
    if (fileInput) fileInput.value = ''
    selectedFileName = null
    error = null
    syncMessage = null
    syncError = null
    hasImported = false
    orders = []
    chargeRows = []
    lastSuccessfulImport = null
  }

  async function runImport(): Promise<void> {
    const f = fileInput?.files?.[0]
    if (!f) {
      error = 'Choose a file first.'
      return
    }
    loading = true
    error = null
    syncMessage = null
    syncError = null
    orders = []
    chargeRows = []
    hasImported = false
    lastSuccessfulImport = null

    try {
      const buf = await f.arrayBuffer()
      if (dataType === 'charges') {
        const rows = parseChargesWorkbook(buf, broker)
        chargeRows = rows
        lastSuccessfulImport = 'charges'
        hasImported = true
      } else {
        const source = broker as OrderSource
        const rows = enrichFromBuffers([{ buf, source }])
        orders = rows
        lastSuccessfulImport = 'trade'
        hasImported = true
      }
    } catch (e: unknown) {
      error = e instanceof Error ? e.message : String(e)
      hasImported = false
      lastSuccessfulImport = null
    } finally {
      loading = false
    }
  }

  function resetImportForm(): void {
    if (fileInput) fileInput.value = ''
    selectedFileName = null
    orders = []
    chargeRows = []
    hasImported = false
    lastSuccessfulImport = null
    error = null
    syncError = null
    tablePage = 1
    broker = 'dhan'
    dataType = 'trade'
  }

  async function syncToFirestore(): Promise<void> {
    if (!canSyncToFirestore) return
    syncing = true
    syncMessage = null
    syncError = null
    try {
      if (lastSuccessfulImport === 'trade') {
        const rep = await syncTradeImportToFirestore(orders)
        resetImportForm()
        syncMessage = `Successfully synced to Firebase. ${rep.orderCount} order line(s) saved. Open Home and use Apply to load them. Reports: ${rep.consolidatedCount} consolidated + ${rep.symbolCount} symbol documents (from this import + existing trading-charges in those years).`
      } else {
        const rep = await syncChargesImportToFirestore(chargeRows, broker)
        resetImportForm()
        syncMessage = `Successfully synced ${rep.dayCount} day(s) to trading-charges (id: date-broker). Reports: ${rep.consolidatedCount} consolidated + ${rep.symbolCount} symbol documents (scoped orders + trading-charges for those years).`
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e)
      syncError = formatImportSyncPermissionHint(lastSuccessfulImport === 'charges', msg)
    } finally {
      syncing = false
    }
  }
</script>

<div class="subpage">
  <h2 class="subpage__title">Import</h2>
  <p class="subpage__lead">
    <strong>Trade</strong> — import a tradebook to preview rows (same as Home → Per order), then <strong>Sync to Firestore</strong> to save them. Home only reads from Firestore.
    <strong>Charges</strong> — import Dhan (<code class="subpage__code">Global Transactions</code>) or Zerodha (one sheet per <code class="subpage__code">dd-mm-yyyy</code>), then sync to <code class="subpage__code">trading-charges</code> (document id <code class="subpage__code">yyyy-mm-dd-broker</code>). Dhan amounts are stored negative (outflows).
  </p>

  <section class="import-section" aria-labelledby="import-form-title">
    <h3 id="import-form-title" class="import-section__heading">Import</h3>
    <form class="import-form" onsubmit={(e) => e.preventDefault()}>
      <div class="import-form__row">
        <label class="import-field">
          <span class="import-field__label">Broker</span>
          <select class="import-field__select" bind:value={broker} aria-label="Broker" disabled={loading || syncing}>
            <option value="dhan">Dhan</option>
            <option value="zerodha">Zerodha</option>
          </select>
        </label>

        <label class="import-field">
          <span class="import-field__label">Data type</span>
          <select class="import-field__select" bind:value={dataType} aria-label="Data type" disabled={loading || syncing}>
            <option value="trade">Trade</option>
            <option value="charges">Charges</option>
          </select>
        </label>

        <div class="import-field import-field--grow">
          <span class="import-field__label" id="import-file-label">File</span>
          <div class="import-file__controls">
            <input
              bind:this={fileInput}
              type="file"
              class="import-file__input"
              accept=".xlsx,.xls,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              aria-labelledby="import-file-label"
              disabled={loading || syncing}
              onchange={onFileChange}
            />
            {#if selectedFileName}
              <span class="import-file__name" title={selectedFileName}>{selectedFileName}</span>
              <button type="button" class="import-file__clear" onclick={clearFile} disabled={loading || syncing}>Clear</button>
            {/if}
          </div>
        </div>

        <div class="import-field import-field--action">
          <span class="import-field__label import-field__label--spacer" aria-hidden="true">Import</span>
          <button
            type="button"
            class="btn-import"
            onclick={runImport}
            disabled={loading || syncing || !selectedFileName}
          >
            {loading ? 'Importing…' : 'Import'}
          </button>
        </div>

        <div class="import-field import-field--action">
          <span class="import-field__label import-field__label--spacer" aria-hidden="true">Sync</span>
          <button
            type="button"
            class="btn-sync-firestore"
            onclick={syncToFirestore}
            disabled={syncing || loading || !canSyncToFirestore}
            aria-busy={syncing}
            title={!canSyncToFirestore
              ? 'Import a file with the matching Data type (Trade or Charges) first'
              : lastSuccessfulImport === 'charges'
                ? 'Save daily charges to trading-charges (id: date-broker)'
                : 'Save imported trade rows to orders'}
          >
            {syncing ? 'Syncing…' : 'Sync to Firestore'}
          </button>
        </div>
      </div>
    </form>
  </section>

  {#if syncMessage}
    <p class="status sync-ok import-feedback" role="status">{syncMessage}</p>
  {/if}
  {#if syncError}
    <p class="status err import-feedback" role="alert">{syncError}</p>
  {/if}

  {#if loading}
    <p class="status">Reading file…</p>
  {:else if error}
    <p class="status err" role="alert">{error}</p>
  {:else if importTypeMismatch}
    <p class="status">
      Last import was <strong>{lastSuccessfulImport === 'trade' ? 'Trade' : 'Charges'}</strong>. Select the same
      <strong>Data type</strong> to view it, or import again.
    </p>
  {:else if hasImported && dataType === 'charges' && chargeRows.length === 0}
    <p class="status">No daily charge rows were parsed from this file.</p>
  {:else if hasImported && dataType === 'trade' && orders.length === 0}
    <p class="status">No trade rows were parsed from this file.</p>
  {:else if hasImported && dataType === 'charges'}
    <div class="table-with-pager">
      <div class="table-wrap">
        <ChargesDailyTable rows={paginatedChargeRows} dateSortDir={dateSortDir} onDateSort={clickDateSort} />
      </div>
      <TablePagination bind:page={tablePage} bind:pageSize={tablePageSize} totalItems={displayChargeRows.length} idPrefix="import-charges" />
    </div>
    <p class="foot import-table-foot">{displayChargeRows.length} day(s) of charges from file</p>
  {:else if hasImported && dataType === 'trade'}
    <div class="table-with-pager">
      <div class="table-wrap">
        <OrdersTableOrder
          rows={paginatedOrderRows}
          dateSortDir={dateSortDir}
          timeSortDir={timeSortDir}
          onDateSort={clickDateSort}
          onTimeSort={clickTimeSort}
        />
      </div>
      <TablePagination bind:page={tablePage} bind:pageSize={tablePageSize} totalItems={displayRows.length} idPrefix="import" />
    </div>
    <p class="foot import-table-foot">
      {displayRows.length} order line(s) from file
    </p>
  {/if}

  <ul class="subpage__list">
    <li>
      <strong>Firestore</strong> — Saving happens only here (<strong>Sync to Firestore</strong>): trades → <code class="subpage__code">orders</code>; charges → <code class="subpage__code">trading-charges</code>. Reports are rebuilt from <strong>this import’s trades in memory</strong> (trade sync) plus scoped reads of the other collection for the same calendar years — not a full-database read. <strong>Home</strong> — Apply loads <code class="subpage__code">orders</code> for the order-line report; daily/monthly/quarterly/yearly and symbol rollups are read from <code class="subpage__code">reportsConsolidated</code> / <code class="subpage__code">reportsSymbol</code> after they are rebuilt here.
    </li>
    <li>
      <strong>Trade</strong> — Uses the same Excel parsing as the bundled tradebooks (Dhan / Zerodha columns).
    </li>
    <li>
      <strong>Charges</strong> — Dhan: sheet <strong>Global Transactions</strong> (sums by trade date). Zerodha: one tab per settlement day; levy block at the bottom of each sheet.
    </li>
  </ul>
</div>

<style>
  @import './import-page.css';
</style>
