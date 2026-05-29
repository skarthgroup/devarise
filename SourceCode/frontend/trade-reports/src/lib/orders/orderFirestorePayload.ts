import { calendarDateIST } from './computeDateBuckets'
import type { EnrichedOrder } from './types'

/**
 * Fields written to Firestore. position / orderType / profitLoss are derived via enrich on read.
 * orderId (Zerodha) and product (Dhan) are not stored — they are only used when parsing Excel.
 * `tradeDateKey` is IST yyyy-mm-dd for indexed report rebuilds (range queries).
 */
export function enrichedOrderToFirestoreData(o: EnrichedOrder): Record<string, unknown> {
  return {
    id: o.id,
    source: o.source,
    symbol: o.symbol,
    side: o.side,
    quantity: o.quantity,
    avgPrice: o.avgPrice,
    at: o.at,
    tradeDateKey: calendarDateIST(o.at),
  }
}
