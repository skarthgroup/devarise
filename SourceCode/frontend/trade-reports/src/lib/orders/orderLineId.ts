import type { OrderSource } from './types'

/**
 * Stable line id for Firestore and UI: epoch-ms-symbol-broker-qty-price.
 * Symbol is sanitized (no slashes); datetime is milliseconds since epoch from `at` ISO.
 */
export function orderLineId(
  atIso: string,
  symbol: string,
  source: OrderSource,
  quantity: number,
  price: number,
): string {
  const t = new Date(atIso).getTime()
  const sym = symbol.trim().replace(/\//g, '_').replace(/\s+/g, '_')
  return `${t}-${sym}-${source}-${quantity}-${price}`
}
