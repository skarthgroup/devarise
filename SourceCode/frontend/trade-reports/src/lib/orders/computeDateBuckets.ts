import { computeTradeCharges } from '../charges/indiaEquity'
import type { EquitySegment } from '../charges/types'
import {
  monthPeriodKey,
  quarterPeriodKey,
  REPORT_ALL_TIME_PERIOD_KEY,
  yearPeriodKey,
} from '../reports/periodKeys'
import type { DateBucketRow, SymbolPeriodRow } from './summaryTypes'
import type { EnrichedOrder } from './types'

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/** Single row key for “all time” aggregates (same as Firestore `reports*` allTime periodKey). */
export const REPORT_ALL_TIME_KEY = REPORT_ALL_TIME_PERIOD_KEY

export type ReportPeriodBucket = 'daily' | 'monthly' | 'quarterly' | 'yearly' | 'allTime'

function periodKeyFor(istYmd: string, bucket: ReportPeriodBucket): string {
  switch (bucket) {
    case 'daily':
      return istYmd
    case 'monthly':
      return monthPeriodKey(istYmd)
    case 'quarterly':
      return quarterPeriodKey(istYmd)
    case 'yearly':
      return yearPeriodKey(istYmd)
    case 'allTime':
      return REPORT_ALL_TIME_KEY
  }
}

type Agg = {
  lineCount: number
  dhan: number
  zerodha: number
  symbols: Set<string>
  turnover: number
  brokerage: number
  stt: number
  exchReg: number
  igst: number
  totalChg: number
  sumPl: number
  rowsWithPl: number
}

function emptyAgg(): Agg {
  return {
    lineCount: 0,
    dhan: 0,
    zerodha: 0,
    symbols: new Set(),
    turnover: 0,
    brokerage: 0,
    stt: 0,
    exchReg: 0,
    igst: 0,
    totalChg: 0,
    sumPl: 0,
    rowsWithPl: 0,
  }
}

function addOrderLine(a: Agg, row: EnrichedOrder, zerodhaEquityMode: EquitySegment): void {
  a.lineCount++
  if (row.source === 'dhan') a.dhan++
  else a.zerodha++
  a.symbols.add(row.symbol)
  a.turnover += Math.abs(row.quantity * row.avgPrice)
  const ch = computeTradeCharges({
    source: row.source,
    side: row.side,
    quantity: row.quantity,
    avgPrice: row.avgPrice,
    dhanProduct: row.product,
    zerodhaEquityMode,
  })
  a.brokerage += ch.brokerage
  a.stt += ch.stt
  a.exchReg += ch.otherRegulatory
  a.igst += ch.integratedGst
  a.totalChg += ch.total
  if (row.profitLoss !== null) {
    a.sumPl += row.profitLoss
    a.rowsWithPl++
  }
}

/** YYYY-MM-DD in Asia/Kolkata */
export function calendarDateIST(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
}

/**
 * Aggregate visible orders by calendar period (IST).
 */
export function computePeriodAggregateRows(
  visible: EnrichedOrder[],
  zerodhaEquityMode: EquitySegment,
  bucket: ReportPeriodBucket,
  dateSortDir: 'asc' | 'desc',
): DateBucketRow[] {
  const map = new Map<string, Agg>()
  for (const row of visible) {
    const dk = calendarDateIST(row.at)
    if (!dk) continue
    const pk = periodKeyFor(dk, bucket)
    let a = map.get(pk)
    if (!a) {
      a = emptyAgg()
      map.set(pk, a)
    }
    addOrderLine(a, row, zerodhaEquityMode)
  }

  const out: DateBucketRow[] = []
  for (const [dateKey, a] of map) {
    const tradePl = a.rowsWithPl > 0 ? round2(a.sumPl) : null
    const netPl = round2((a.rowsWithPl > 0 ? a.sumPl : 0) - a.totalChg)
    out.push({
      dateKey,
      lineCount: a.lineCount,
      dhanCount: a.dhan,
      zerodhaCount: a.zerodha,
      uniqueSymbols: a.symbols.size,
      turnover: round2(a.turnover),
      brokerage: round2(a.brokerage),
      stt: round2(a.stt),
      exchReg: round2(a.exchReg),
      igst: round2(a.igst),
      totalChg: round2(a.totalChg),
      tradePl,
      netPl,
    })
  }
  out.sort((x, y) => {
    const c = x.dateKey.localeCompare(y.dateKey)
    return dateSortDir === 'asc' ? c : -c
  })
  return out
}

type SymbolAgg = Omit<Agg, 'symbols'> & { symbol: string }

function emptySymbolAgg(symbol: string): SymbolAgg {
  return {
    symbol,
    lineCount: 0,
    dhan: 0,
    zerodha: 0,
    turnover: 0,
    brokerage: 0,
    stt: 0,
    exchReg: 0,
    igst: 0,
    totalChg: 0,
    sumPl: 0,
    rowsWithPl: 0,
  }
}

function addOrderLineSym(a: SymbolAgg, row: EnrichedOrder, zerodhaEquityMode: EquitySegment): void {
  a.lineCount++
  if (row.source === 'dhan') a.dhan++
  else a.zerodha++
  a.turnover += Math.abs(row.quantity * row.avgPrice)
  const ch = computeTradeCharges({
    source: row.source,
    side: row.side,
    quantity: row.quantity,
    avgPrice: row.avgPrice,
    dhanProduct: row.product,
    zerodhaEquityMode,
  })
  a.brokerage += ch.brokerage
  a.stt += ch.stt
  a.exchReg += ch.otherRegulatory
  a.igst += ch.integratedGst
  a.totalChg += ch.total
  if (row.profitLoss !== null) {
    a.sumPl += row.profitLoss
    a.rowsWithPl++
  }
}

/**
 * Aggregate by calendar period and symbol (IST).
 */
export function computeSymbolPeriodRows(
  visible: EnrichedOrder[],
  zerodhaEquityMode: EquitySegment,
  bucket: ReportPeriodBucket,
  dateSortDir: 'asc' | 'desc',
): SymbolPeriodRow[] {
  const outer = new Map<string, Map<string, SymbolAgg>>()
  for (const row of visible) {
    const dk = calendarDateIST(row.at)
    if (!dk) continue
    const periodKey = periodKeyFor(dk, bucket)
    const sym = row.symbol.trim() || '—'
    let inner = outer.get(periodKey)
    if (!inner) {
      inner = new Map()
      outer.set(periodKey, inner)
    }
    let a = inner.get(sym)
    if (!a) {
      a = emptySymbolAgg(sym)
      inner.set(sym, a)
    }
    addOrderLineSym(a, row, zerodhaEquityMode)
  }

  const out: SymbolPeriodRow[] = []
  for (const [periodKey, inner] of outer) {
    for (const [, a] of inner) {
      const tradePl = a.rowsWithPl > 0 ? round2(a.sumPl) : null
      const netPl = round2((a.rowsWithPl > 0 ? a.sumPl : 0) - a.totalChg)
      out.push({
        periodKey,
        symbol: a.symbol,
        lineCount: a.lineCount,
        dhanCount: a.dhan,
        zerodhaCount: a.zerodha,
        turnover: round2(a.turnover),
        brokerage: round2(a.brokerage),
        stt: round2(a.stt),
        exchReg: round2(a.exchReg),
        igst: round2(a.igst),
        totalChg: round2(a.totalChg),
        tradePl,
        netPl,
      })
    }
  }
  out.sort((x, y) => {
    const c = x.periodKey.localeCompare(y.periodKey)
    if (c !== 0) return dateSortDir === 'asc' ? c : -c
    return x.symbol.localeCompare(y.symbol)
  })
  return out
}

export function computeDateBucketRows(
  visible: EnrichedOrder[],
  zerodhaEquityMode: EquitySegment,
  dateSortDir: 'asc' | 'desc',
): DateBucketRow[] {
  return computePeriodAggregateRows(visible, zerodhaEquityMode, 'daily', dateSortDir)
}
