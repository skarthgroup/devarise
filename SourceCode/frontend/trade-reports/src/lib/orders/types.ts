export type OrderSource = 'dhan' | 'zerodha'

/** Raw fill before consolidation (one row per trade in the file). */
export interface NormalizedOrder {
  id: string
  source: OrderSource
  symbol: string
  side: 'buy' | 'sell'
  quantity: number
  price: number
  /** ISO 8601 */
  at: string
  orderId?: string
  tradeId?: string
  product?: string
}

export type OrderKind =
  | 'Partial Long'
  | 'Long'
  | 'Partial Short'
  | 'Short'
  | 'Partial Book'
  | 'Book'

/** One display row after merging same-time fills and computing position / P&amp;L. */
export interface EnrichedOrder {
  id: string
  source: OrderSource
  symbol: string
  side: 'buy' | 'sell'
  quantity: number
  /** Weighted average execution price (same-time trades merged). */
  avgPrice: number
  at: string
  orderId?: string
  /** Dhan export product (e.g. INTRADAY) for segment inference. */
  product?: string
  /** Net quantity held after this line (positive long, negative short). */
  position: number
  orderType: OrderKind
  /** Realized P&amp;L on this line when booking/reducing; null when opening only. */
  profitLoss: number | null
}
