import { collection, doc, getDocs, query, where, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { enrichOrders } from './enrich'
import { enrichedOrderToFirestoreData } from './orderFirestorePayload'
import type { EnrichedOrder, NormalizedOrder, OrderSource } from './types'

export { enrichedOrderToFirestoreData }

const COLLECTION = 'orders'

/**
 * Upsert all rows to the `orders` collection (doc id = order id). Batches of 500.
 * Use from the Import page after a successful trade import — this is the only UI path that writes orders.
 */
export async function syncEnrichedOrdersToFirestore(orders: EnrichedOrder[]): Promise<void> {
  if (orders.length === 0) return
  const col = collection(db, COLLECTION)
  const maxBatch = 500
  for (let i = 0; i < orders.length; i += maxBatch) {
    const batch = writeBatch(db)
    for (const o of orders.slice(i, i + maxBatch)) {
      const ref = doc(col, o.id)
      batch.set(ref, enrichedOrderToFirestoreData(o))
    }
    await batch.commit()
  }
}

function docToNormalized(docId: string, data: Record<string, unknown>): NormalizedOrder {
  const source = data.source
  if (source !== 'dhan' && source !== 'zerodha') {
    throw new Error(`Invalid order source for ${docId}`)
  }
  return {
    id: typeof data.id === 'string' ? data.id : docId,
    source,
    symbol: String(data.symbol ?? ''),
    side: data.side === 'sell' ? 'sell' : 'buy',
    quantity: Number(data.quantity),
    price: Number(data.avgPrice),
    at: String(data.at ?? ''),
  }
}

/**
 * Load orders from Firestore and run enrich so position, orderType, and profitLoss match the app.
 * Stored docs are consolidated lines (avgPrice); raw/consolidated both use that set for re-enrichment.
 */
export async function loadOrdersFromFirestore(broker: 'all' | OrderSource): Promise<EnrichedOrder[]> {
  const col = collection(db, COLLECTION)
  const q =
    broker === 'all'
      ? query(col, where('source', 'in', ['dhan', 'zerodha']))
      : query(col, where('source', '==', broker))

  const snap = await getDocs(q)
  const normalized: NormalizedOrder[] = []
  snap.forEach((d) => {
    const data = d.data() as Record<string, unknown>
    normalized.push(docToNormalized(d.id, data))
  })
  return enrichOrders(normalized, normalized)
}

/**
 * Orders whose `tradeDateKey` (IST yyyy-mm-dd) falls in [minKey, maxKey] inclusive.
 * Only documents written after `tradeDateKey` was added are returned; re-sync old rows to backfill.
 */
export async function loadOrdersForTradeDateRange(
  minTradeDateKey: string,
  maxTradeDateKey: string,
): Promise<EnrichedOrder[]> {
  const col = collection(db, COLLECTION)
  const q = query(
    col,
    where('tradeDateKey', '>=', minTradeDateKey),
    where('tradeDateKey', '<=', maxTradeDateKey),
  )
  const snap = await getDocs(q)
  const normalized: NormalizedOrder[] = []
  snap.forEach((d) => {
    const data = d.data() as Record<string, unknown>
    normalized.push(docToNormalized(d.id, data))
  })
  return enrichOrders(normalized, normalized)
}

/** Merge per-year range loads (dedupe by order id). */
export async function loadOrdersForCalendarYears(years: number[]): Promise<EnrichedOrder[]> {
  const byId = new Map<string, EnrichedOrder>()
  for (const y of years) {
    const rows = await loadOrdersForTradeDateRange(`${y}-01-01`, `${y}-12-31`)
    for (const o of rows) byId.set(o.id, o)
  }
  return [...byId.values()]
}
