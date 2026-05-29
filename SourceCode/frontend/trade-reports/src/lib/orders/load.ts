import type { EnrichedOrder, NormalizedOrder, OrderSource } from './types'
import { consolidateFills } from './consolidate'
import { enrichOrders } from './enrich'
import { parseWorkbook, readWorkbookFromArrayBuffer } from './parse'

/** Served from `public/data-files` (copy of `data-files/`). */
export const ORDER_DATA_FILES = {
  zerodha: '/data-files/Zerodha_tradebook-GRF463-EQ.xlsx',
  dhan: '/data-files/Dhan_TRADE_HISTORY_CSV_1110795202_2026-02-20_2026-03-22_0_.xlsx',
} as const

async function fetchWorkbook(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`)
  return res.arrayBuffer()
}

/** Build enriched per-order rows from raw workbook buffers (used by the Firestore seed script). */
export function enrichFromBuffers(loaded: { buf: ArrayBuffer; source: OrderSource }[]): EnrichedOrder[] {
  const raw: NormalizedOrder[] = []
  for (const { buf, source } of loaded) {
    raw.push(...parseWorkbook(readWorkbookFromArrayBuffer(buf), source))
  }
  const consolidated = consolidateFills(raw)
  return enrichOrders(raw, consolidated)
}

/**
 * Load and enrich orders from static Excel copies (e.g. seeding Firestore offline).
 * Symbol / date filters are applied in the UI after enrichment so position and P/L stay correct.
 */
export async function loadOrders(broker: 'all' | OrderSource): Promise<EnrichedOrder[]> {
  const tasks: Promise<{ buf: ArrayBuffer; source: OrderSource }>[] = []
  if (broker === 'all' || broker === 'zerodha') {
    tasks.push(
      fetchWorkbook(ORDER_DATA_FILES.zerodha).then((buf) => ({ buf, source: 'zerodha' })),
    )
  }
  if (broker === 'all' || broker === 'dhan') {
    tasks.push(fetchWorkbook(ORDER_DATA_FILES.dhan).then((buf) => ({ buf, source: 'dhan' })))
  }

  if (tasks.length === 0) return []

  const loaded = await Promise.all(tasks)
  return enrichFromBuffers(loaded)
}

/** @deprecated Use `loadOrders('all')` */
export async function loadAllOrders(): Promise<EnrichedOrder[]> {
  return loadOrders('all')
}
