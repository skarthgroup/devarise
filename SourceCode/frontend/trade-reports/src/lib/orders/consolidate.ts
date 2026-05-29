import { orderLineId } from './orderLineId'
import type { NormalizedOrder } from './types'

export function atSeconds(iso: string): string {
  return iso.slice(0, 19)
}

function groupKey(symbol: string, atIso: string, orderId: string): string {
  return `${symbol}\t${orderId}\t${atSeconds(atIso)}`
}

/** Zerodha only: merge fills with same symbol, order id, and execution second (weighted avg price). */
function consolidateZerodha(fills: NormalizedOrder[]): NormalizedOrder[] {
  const map = new Map<
    string,
    { qty: number; notional: number; side: 'buy' | 'sell'; first: NormalizedOrder; tradeIds: string[] }
  >()

  for (const f of fills) {
    if (!f.orderId) {
      map.set(`solo-${f.id}`, {
        qty: f.quantity,
        notional: f.quantity * f.price,
        side: f.side,
        first: f,
        tradeIds: f.tradeId ? [f.tradeId] : [],
      })
      continue
    }

    const key = groupKey(f.symbol, f.at, f.orderId)
    const prev = map.get(key)
    const notional = f.quantity * f.price

    if (!prev) {
      map.set(key, {
        qty: f.quantity,
        notional,
        side: f.side,
        first: f,
        tradeIds: f.tradeId ? [f.tradeId] : [],
      })
      continue
    }

    if (prev.side !== f.side) {
      map.set(`${key}#${f.tradeId ?? f.id}`, {
        qty: f.quantity,
        notional,
        side: f.side,
        first: f,
        tradeIds: f.tradeId ? [f.tradeId] : [],
      })
      continue
    }

    prev.qty += f.quantity
    prev.notional += notional
    if (f.tradeId) prev.tradeIds.push(f.tradeId)
  }

  const out: NormalizedOrder[] = []
  for (const [, v] of map) {
    const avg = v.qty > 0 ? v.notional / v.qty : 0
    const base = v.first
    out.push({
      ...base,
      id: orderLineId(base.at, base.symbol, 'zerodha', v.qty, avg),
      quantity: v.qty,
      price: avg,
      tradeId: v.tradeIds.length ? v.tradeIds.join(',') : base.tradeId,
    })
  }

  return out
}

/** Dhan exports are already one row per trade; do not merge by time (no stable order id). */
export function consolidateFills(fills: NormalizedOrder[]): NormalizedOrder[] {
  const zerodha = fills.filter((f) => f.source === 'zerodha')
  const dhan = fills.filter((f) => f.source === 'dhan')
  return [...consolidateZerodha(zerodha), ...dhan]
}
