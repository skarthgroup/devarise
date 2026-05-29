import type { EnrichedOrder, NormalizedOrder, OrderKind } from './types'
import { atSeconds } from './consolidate'

type SymbolState = { net: number; cost: number }

function getState(symbols: Map<string, SymbolState>, symbol: string): SymbolState {
  let s = symbols.get(symbol)
  if (!s) {
    s = { net: 0, cost: 0 }
    symbols.set(symbol, s)
  }
  return s
}

function applyTrade(
  state: SymbolState,
  side: 'buy' | 'sell',
  qty: number,
  price: number,
): { posAfter: number; realizedPnl: number } {
  const signed = side === 'buy' ? qty : -qty
  let realizedPnl = 0

  if (state.net === 0) {
    state.net = signed
    state.cost = price
    return { posAfter: state.net, realizedPnl: 0 }
  }

  if (state.net > 0 && signed > 0) {
    state.cost = (state.cost * state.net + price * qty) / (state.net + qty)
    state.net += signed
    return { posAfter: state.net, realizedPnl: 0 }
  }

  if (state.net < 0 && signed < 0) {
    const abs = Math.abs(state.net)
    state.cost = (state.cost * abs + price * qty) / (abs + qty)
    state.net += signed
    return { posAfter: state.net, realizedPnl: 0 }
  }

  if (state.net > 0 && signed < 0) {
    let sellLeft = qty
    if (state.net > 0) {
      const close = Math.min(sellLeft, state.net)
      realizedPnl += (price - state.cost) * close
      state.net -= close
      sellLeft -= close
    }
    if (sellLeft > 0) {
      state.net -= sellLeft
      state.cost = price
    }
    return { posAfter: state.net, realizedPnl }
  }

  if (state.net < 0 && signed > 0) {
    let buyLeft = qty
    const absNet = Math.abs(state.net)
    if (absNet > 0) {
      const cover = Math.min(buyLeft, absNet)
      realizedPnl += (state.cost - price) * cover
      state.net += cover
      buyLeft -= cover
    }
    if (buyLeft > 0) {
      state.net += buyLeft
      state.cost = price
    }
    return { posAfter: state.net, realizedPnl }
  }

  return { posAfter: state.net, realizedPnl: 0 }
}

function zerodhaOrderMeta(raw: NormalizedOrder[]) {
  const lastSec = new Map<string, string>()
  const secSets = new Map<string, Set<string>>()

  for (const f of raw) {
    if (f.source !== 'zerodha' || !f.orderId) continue
    const k = `${f.symbol}\t${f.orderId}`
    const sec = atSeconds(f.at)
    let set = secSets.get(k)
    if (!set) {
      set = new Set()
      secSets.set(k, set)
    }
    set.add(sec)
    const prev = lastSec.get(k)
    if (!prev || sec > prev) lastSec.set(k, sec)
  }

  return { lastSec, secSets }
}

function isPartialZerodha(f: NormalizedOrder, meta: ReturnType<typeof zerodhaOrderMeta>): boolean {
  if (f.source !== 'zerodha' || !f.orderId) return false
  const k = `${f.symbol}\t${f.orderId}`
  const set = meta.secSets.get(k)
  if (!set || set.size <= 1) return false
  return atSeconds(f.at) !== meta.lastSec.get(k)
}

function classifyOrderType(
  side: 'buy' | 'sell',
  posBefore: number,
  posAfter: number,
  isPartialFill: boolean,
): OrderKind {
  if (posAfter === 0 && posBefore !== 0) return 'Book'

  if (
    posBefore !== 0 &&
    posAfter !== 0 &&
    Math.sign(posBefore) === Math.sign(posAfter) &&
    Math.abs(posAfter) < Math.abs(posBefore)
  ) {
    return 'Partial Book'
  }

  if (posBefore < 0 && posAfter < 0 && posAfter > posBefore) {
    return 'Partial Book'
  }

  if (side === 'sell' && posBefore > 0 && posAfter < 0) {
    return isPartialFill ? 'Partial Short' : 'Short'
  }

  if (side === 'buy' && posAfter > posBefore) {
    if (posBefore < 0 && posAfter <= 0) return 'Partial Book'
    return isPartialFill ? 'Partial Long' : 'Long'
  }

  if (side === 'sell' && posAfter < posBefore && posBefore <= 0) {
    return isPartialFill ? 'Partial Short' : 'Short'
  }

  if (side === 'buy') return isPartialFill ? 'Partial Long' : 'Long'
  return isPartialFill ? 'Partial Short' : 'Short'
}

export function enrichOrders(rawFills: NormalizedOrder[], consolidated: NormalizedOrder[]): EnrichedOrder[] {
  const meta = zerodhaOrderMeta(rawFills)
  const chronological = [...consolidated].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())

  const symbols = new Map<string, SymbolState>()
  const enriched: EnrichedOrder[] = []

  for (const row of chronological) {
    const st = getState(symbols, row.symbol)
    const posBefore = st.net

    const { posAfter, realizedPnl } = applyTrade(st, row.side, row.quantity, row.price)

    const isPartial = isPartialZerodha(row, meta)
    const orderType = classifyOrderType(row.side, posBefore, posAfter, isPartial)

    const booksRealized =
      orderType === 'Book' || orderType === 'Partial Book'
    const profitLoss =
      booksRealized
        ? realizedPnl
        : Math.abs(realizedPnl) < 1e-9
          ? null
          : realizedPnl

    enriched.push({
      id: row.id,
      source: row.source,
      symbol: row.symbol,
      side: row.side,
      quantity: row.quantity,
      avgPrice: row.price,
      at: row.at,
      orderId: row.orderId,
      product: row.product,
      position: posAfter,
      orderType,
      profitLoss,
    })
  }

  enriched.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
  return enriched
}
