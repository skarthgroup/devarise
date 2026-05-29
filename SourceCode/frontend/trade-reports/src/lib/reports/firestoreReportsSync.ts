import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import type { EquitySegment } from '../charges/types'
import {
  loadTradingChargesForYears,
  loadTradingChargesLiteFromFirestore,
} from '../charges/firestoreTradingCharges'
import { db } from '../firebase'
import { loadOrdersForCalendarYears, loadOrdersFromFirestore } from '../orders/firestoreOrders'
import type { EnrichedOrder } from '../orders/types'
import type { TradingChargeLite } from '../charges/firestoreTradingCharges'
import {
  buildReportPayloads,
  type ConsolidatedReportPayload,
  type SymbolReportPayload,
} from './aggregateReports'
import { yearsFromIstDateKeys } from './reportIncrementalScope'

const COL_CONSOLIDATED = 'reportsConsolidated'
const COL_SYMBOL = 'reportsSymbol'

function consolidatedToDoc(p: ConsolidatedReportPayload): Record<string, unknown> {
  return {
    id: p.id,
    granularity: p.granularity,
    broker: p.broker,
    periodKey: p.periodKey,
    lineCount: p.lineCount,
    uniqueSymbols: p.uniqueSymbols,
    turnover: p.turnover,
    brokerage: p.brokerage,
    stt: p.stt,
    exchReg: p.exchReg,
    igst: p.igst,
    totalChargesEstimated: p.totalChargesEstimated,
    totalChargesImported: p.totalChargesImported,
    tradePl: p.tradePl,
    netPl: p.netPl,
    rebuiltAt: serverTimestamp(),
  }
}

function symbolToDoc(p: SymbolReportPayload): Record<string, unknown> {
  return {
    id: p.id,
    granularity: p.granularity,
    broker: p.broker,
    periodKey: p.periodKey,
    symbol: p.symbol,
    symbolSlug: p.symbolSlug,
    lineCount: p.lineCount,
    turnover: p.turnover,
    brokerage: p.brokerage,
    stt: p.stt,
    exchReg: p.exchReg,
    igst: p.igst,
    tradePl: p.tradePl,
    rebuiltAt: serverTimestamp(),
  }
}

async function commitInBatches(
  colName: string,
  items: { id: string; data: Record<string, unknown> }[],
): Promise<void> {
  const col = collection(db, colName)
  const maxBatch = 500
  for (let i = 0; i < items.length; i += maxBatch) {
    const batch = writeBatch(db)
    for (const it of items.slice(i, i + maxBatch)) {
      batch.set(doc(col, it.id), it.data)
    }
    await batch.commit()
  }
}

/**
 * Builds and writes report documents from **in-memory** inputs only (no full collection scans).
 * Import should pass: trade sync → `orders` + optional scoped charges; charge sync → `tradingCharges` + scoped orders from DB.
 */
export async function rebuildFirestoreReportsFromImportSnapshot(options: {
  orders: EnrichedOrder[]
  tradingCharges: TradingChargeLite[]
  zerodhaEquityMode?: EquitySegment
}): Promise<{ consolidatedCount: number; symbolCount: number }> {
  const { orders, tradingCharges, zerodhaEquityMode = 'intraday' } = options
  const { consolidated, bySymbol } = buildReportPayloads(orders, tradingCharges, zerodhaEquityMode)

  await commitInBatches(
    COL_CONSOLIDATED,
    consolidated.map((p) => ({ id: p.id, data: consolidatedToDoc(p) })),
  )
  await commitInBatches(
    COL_SYMBOL,
    bySymbol.map((p) => ({ id: p.id, data: symbolToDoc(p) })),
  )

  return { consolidatedCount: consolidated.length, symbolCount: bySymbol.length }
}

export type RebuildFirestoreReportsOptions = {
  zerodhaEquityMode?: EquitySegment
  /**
   * IST `yyyy-mm-dd` dates touched by this sync (trade lines or charge days).
   * When set and non-empty, loads only orders/charges in those **calendar years** (range queries) — not entire collections.
   * Omit or leave empty to scan all `orders` and `trading-charges` (heavy at scale).
   */
  affectedIstDateKeys?: string[]
}

/**
 * Rebuilds rollup documents. Prefer passing `affectedIstDateKeys` from Import after sync so Firestore reads stay scoped to affected years.
 * Requires `tradeDateKey` on order docs (written on new syncs); older orders without it are skipped until re-synced.
 */
export async function rebuildFirestoreReports(
  options: RebuildFirestoreReportsOptions = {},
): Promise<{
  consolidatedCount: number
  symbolCount: number
  /** True when the full collection was loaded (no/affecting keys or incremental had nothing to query). */
  usedFullFirestoreScan: boolean
}> {
  const { zerodhaEquityMode = 'intraday', affectedIstDateKeys } = options

  const keys = (affectedIstDateKeys ?? []).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
  const years = yearsFromIstDateKeys(keys)

  let usedFullFirestoreScan: boolean
  let orders: EnrichedOrder[]
  let charges: TradingChargeLite[]

  if (keys.length > 0 && years.length > 0) {
    orders = await loadOrdersForCalendarYears(years)
    charges = await loadTradingChargesForYears(years)
    usedFullFirestoreScan = false
  } else {
    orders = await loadOrdersFromFirestore('all')
    charges = await loadTradingChargesLiteFromFirestore()
    usedFullFirestoreScan = true
  }

  const { consolidated, bySymbol } = buildReportPayloads(orders, charges, zerodhaEquityMode)

  await commitInBatches(
    COL_CONSOLIDATED,
    consolidated.map((p) => ({ id: p.id, data: consolidatedToDoc(p) })),
  )
  await commitInBatches(
    COL_SYMBOL,
    bySymbol.map((p) => ({ id: p.id, data: symbolToDoc(p) })),
  )

  return {
    consolidatedCount: consolidated.length,
    symbolCount: bySymbol.length,
    usedFullFirestoreScan,
  }
}
