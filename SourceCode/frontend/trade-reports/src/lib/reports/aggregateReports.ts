import { computeTradeCharges } from '../charges/indiaEquity'
import type { TradingChargeLite } from '../charges/firestoreTradingCharges'
import type { EquitySegment } from '../charges/types'
import { calendarDateIST } from '../orders/computeDateBuckets'
import type { EnrichedOrder, OrderSource } from '../orders/types'
import { dateMatchesPeriod, periodKeysForIstDate } from './periodKeys'
import type { ReportBroker, ReportGranularity } from './reportTypes'

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

const SEP = '\t'

export function symbolDocSlug(symbol: string): string {
  const s = symbol
    .trim()
    .replace(/[/\\]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 220)
  return s || 'UNKNOWN'
}

/** Doc id: `{periodKey}_{granularity}_{broker}` */
export function consolidatedReportDocId(
  periodKey: string,
  granularity: ReportGranularity,
  broker: ReportBroker,
): string {
  return `${periodKey}_${granularity}_${broker}`
}

/** Doc id: `{periodKey}_{granularity}_{broker}_{symbolSlug}` */
export function symbolReportDocId(
  periodKey: string,
  granularity: ReportGranularity,
  broker: ReportBroker,
  symbolSlug: string,
): string {
  return `${periodKey}_${granularity}_${broker}_${symbolSlug}`
}

type OrderAgg = {
  lineCount: number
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

function emptyAgg(): OrderAgg {
  return {
    lineCount: 0,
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

function addLine(a: OrderAgg, row: EnrichedOrder, zerodhaEquityMode: EquitySegment): void {
  const ch = computeTradeCharges({
    source: row.source,
    side: row.side,
    quantity: row.quantity,
    avgPrice: row.avgPrice,
    dhanProduct: row.product,
    zerodhaEquityMode,
  })
  a.lineCount++
  a.symbols.add(row.symbol)
  a.turnover += Math.abs(row.quantity * row.avgPrice)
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

function brokerMatches(rowSource: OrderSource, target: ReportBroker): boolean {
  if (target === 'all') return true
  return rowSource === target
}

function sumImportedChargesForPeriod(
  charges: TradingChargeLite[],
  target: ReportBroker,
  granularity: ReportGranularity,
  periodKey: string,
): { sum: number; count: number } {
  let sum = 0
  let count = 0
  for (const c of charges) {
    if (target !== 'all' && c.broker !== target) continue
    if (!dateMatchesPeriod(c.date, granularity, periodKey)) continue
    sum += c.netAmount
    count++
  }
  return { sum: round2(sum), count }
}

export type ConsolidatedReportPayload = {
  id: string
  granularity: ReportGranularity
  broker: ReportBroker
  periodKey: string
  lineCount: number
  uniqueSymbols: number
  turnover: number
  brokerage: number
  stt: number
  exchReg: number
  igst: number
  totalChargesEstimated: number
  totalChargesImported: number | null
  tradePl: number | null
  netPl: number
}

export type SymbolReportPayload = {
  id: string
  granularity: ReportGranularity
  broker: ReportBroker
  periodKey: string
  symbol: string
  symbolSlug: string
  lineCount: number
  turnover: number
  brokerage: number
  stt: number
  exchReg: number
  igst: number
  tradePl: number | null
}

/**
 * Build consolidated (portfolio) and per-symbol report payloads for Firestore.
 * Symbol rows omit imported total charges and net P/L; consolidated rows include them.
 */
export function buildReportPayloads(
  orders: EnrichedOrder[],
  tradingCharges: TradingChargeLite[],
  zerodhaEquityMode: EquitySegment,
): { consolidated: ConsolidatedReportPayload[]; bySymbol: SymbolReportPayload[] } {
  const cons = new Map<string, OrderAgg>()
  const sym = new Map<string, OrderAgg>()

  function consKey(granularity: ReportGranularity, broker: ReportBroker, periodKey: string): string {
    return [granularity, broker, periodKey].join(SEP)
  }

  function symKey(
    granularity: ReportGranularity,
    broker: ReportBroker,
    periodKey: string,
    slug: string,
  ): string {
    return [granularity, broker, periodKey, slug].join(SEP)
  }

  for (const row of orders) {
    const dk = calendarDateIST(row.at)
    if (!dk) continue

    const periodList = periodKeysForIstDate(dk)
    const slug = symbolDocSlug(row.symbol)

    for (const { granularity, periodKey } of periodList) {
      for (const broker of ['dhan', 'zerodha', 'all'] as ReportBroker[]) {
        if (!brokerMatches(row.source, broker)) continue

        const ck = consKey(granularity, broker, periodKey)
        let ca = cons.get(ck)
        if (!ca) {
          ca = emptyAgg()
          cons.set(ck, ca)
        }
        addLine(ca, row, zerodhaEquityMode)

        const sk = symKey(granularity, broker, periodKey, slug)
        let sa = sym.get(sk)
        if (!sa) {
          sa = emptyAgg()
          sym.set(sk, sa)
        }
        addLine(sa, row, zerodhaEquityMode)
      }
    }
  }

  /** Periods that only appear in trading-charges still get a consolidated row (no symbol rows). */
  for (const c of tradingCharges) {
    const dk = c.date
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dk)) continue
    for (const { granularity, periodKey } of periodKeysForIstDate(dk)) {
      for (const broker of [c.broker, 'all'] as ReportBroker[]) {
        if (broker !== 'all' && broker !== c.broker) continue
        const ck = consKey(granularity, broker, periodKey)
        if (!cons.has(ck)) cons.set(ck, emptyAgg())
      }
    }
  }

  const consolidated: ConsolidatedReportPayload[] = []
  for (const [key, a] of cons) {
    const parts = key.split(SEP)
    if (parts.length !== 3) continue
    const [granularity, brokerStr, periodKey] = parts as [ReportGranularity, ReportBroker, string]
    const broker = brokerStr
    const tradePl = a.rowsWithPl > 0 ? round2(a.sumPl) : null
    const { sum: importedSum, count: importedCount } = sumImportedChargesForPeriod(
      tradingCharges,
      broker,
      granularity,
      periodKey,
    )
    const totalChargesImported = importedCount > 0 ? importedSum : null
    const totalChargesEstimated = round2(a.totalChg)
    const tp = tradePl ?? 0
    const netPl =
      totalChargesImported !== null
        ? round2(tp + totalChargesImported)
        : round2(tp - totalChargesEstimated)

    consolidated.push({
      id: consolidatedReportDocId(periodKey, granularity, broker),
      granularity,
      broker,
      periodKey,
      lineCount: a.lineCount,
      uniqueSymbols: a.symbols.size,
      turnover: round2(a.turnover),
      brokerage: round2(a.brokerage),
      stt: round2(a.stt),
      exchReg: round2(a.exchReg),
      igst: round2(a.igst),
      totalChargesEstimated,
      totalChargesImported,
      tradePl,
      netPl,
    })
  }

  const bySymbol: SymbolReportPayload[] = []
  for (const [key, a] of sym) {
    const p = key.split(SEP)
    if (p.length !== 4) continue
    const [granularity, broker, periodKey, symbolSlug] = p as [
      ReportGranularity,
      ReportBroker,
      string,
      string,
    ]
    const tradePl = a.rowsWithPl > 0 ? round2(a.sumPl) : null
    const originalSymbol =
      [...a.symbols].length === 1
        ? [...a.symbols][0]
        : [...a.symbols].sort((x, y) => x.localeCompare(y))[0] ?? symbolSlug

    bySymbol.push({
      id: symbolReportDocId(periodKey, granularity, broker, symbolSlug),
      granularity,
      broker,
      periodKey,
      symbol: originalSymbol,
      symbolSlug,
      lineCount: a.lineCount,
      turnover: round2(a.turnover),
      brokerage: round2(a.brokerage),
      stt: round2(a.stt),
      exchReg: round2(a.exchReg),
      igst: round2(a.igst),
      tradePl,
    })
  }

  consolidated.sort((x, y) => x.id.localeCompare(y.id))
  bySymbol.sort((x, y) => x.id.localeCompare(y.id))

  return { consolidated, bySymbol }
}
