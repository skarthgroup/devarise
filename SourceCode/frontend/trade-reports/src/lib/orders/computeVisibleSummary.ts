import { computeTradeCharges } from '../charges/indiaEquity'
import type { EquitySegment } from '../charges/types'
import type { EnrichedOrder } from './types'
import type { SymbolSummaryRow, VisibleSummary } from './summaryTypes'

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export function computeVisibleSummary(
  rows: EnrichedOrder[],
  zerodhaEquityMode: EquitySegment,
): VisibleSummary {
  type Agg = {
    dhan: boolean
    zerodha: boolean
    brokerage: number
    stt: number
    exchReg: number
    igst: number
    totalChg: number
    sumTradePl: number
    rowsWithPl: number
  }
  const bySymbol = new Map<string, Agg>()
  function getAgg(sym: string): Agg {
    let a = bySymbol.get(sym)
    if (!a) {
      a = {
        dhan: false,
        zerodha: false,
        brokerage: 0,
        stt: 0,
        exchReg: 0,
        igst: 0,
        totalChg: 0,
        sumTradePl: 0,
        rowsWithPl: 0,
      }
      bySymbol.set(sym, a)
    }
    return a
  }

  for (const row of rows) {
    const ch = computeTradeCharges({
      source: row.source,
      side: row.side,
      quantity: row.quantity,
      avgPrice: row.avgPrice,
      dhanProduct: row.product,
      zerodhaEquityMode,
    })

    const agg = getAgg(row.symbol)
    if (row.source === 'dhan') agg.dhan = true
    else agg.zerodha = true
    agg.brokerage += ch.brokerage
    agg.stt += ch.stt
    agg.exchReg += ch.otherRegulatory
    agg.igst += ch.integratedGst
    agg.totalChg += ch.total

    if (row.profitLoss !== null) {
      agg.sumTradePl += row.profitLoss
      agg.rowsWithPl++
    }
  }

  const symbolRows: SymbolSummaryRow[] = [...bySymbol.entries()]
    .map(([symbol, a]) => {
      const brokerLabel = a.dhan && a.zerodha ? 'Both' : a.dhan ? 'Dhan' : 'Zerodha'
      const tradePl = a.rowsWithPl > 0 ? round2(a.sumTradePl) : null
      const netPl = round2((a.rowsWithPl > 0 ? a.sumTradePl : 0) - a.totalChg)
      return {
        symbol,
        brokerLabel,
        brokerage: round2(a.brokerage),
        stt: round2(a.stt),
        exchReg: round2(a.exchReg),
        igst: round2(a.igst),
        totalChg: round2(a.totalChg),
        tradePl,
        netPl,
      }
    })
    .sort((x, y) => x.symbol.localeCompare(y.symbol))

  let totBrokerage = 0
  let totStt = 0
  let totExchReg = 0
  let totIgst = 0
  let totChg = 0
  let sumTradePl = 0
  let anyTradePl = false
  let sumNetPl = 0
  for (const r of symbolRows) {
    totBrokerage += r.brokerage
    totStt += r.stt
    totExchReg += r.exchReg
    totIgst += r.igst
    totChg += r.totalChg
    if (r.tradePl !== null) {
      sumTradePl += r.tradePl
      anyTradePl = true
    }
    sumNetPl += r.netPl
  }

  const totals = {
    brokerage: round2(totBrokerage),
    stt: round2(totStt),
    exchReg: round2(totExchReg),
    igst: round2(totIgst),
    totalChg: round2(totChg),
    tradePl: anyTradePl ? round2(sumTradePl) : null,
    netPl: round2(sumNetPl),
  }

  return {
    count: rows.length,
    symbolRows,
    totals,
  }
}
