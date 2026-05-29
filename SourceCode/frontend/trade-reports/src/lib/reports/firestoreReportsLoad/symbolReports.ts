import { collection, getDocs, query, where } from 'firebase/firestore'
import { db } from '../../firebase'
import type { SymbolPeriodRow } from '../../orders/summaryTypes'
import type { ReportBroker, ReportGranularity } from '../reportTypes'

export const COL_SYMBOL = 'reportsSymbol'

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

type SymbolRaw = {
  periodKey: string
  symbol: string
  symbolSlug: string
  broker: ReportBroker
  lineCount: number
  turnover: number
  brokerage: number
  stt: number
  exchReg: number
  igst: number
  tradePl: number | null
}

function parseSymbol(data: Record<string, unknown>): SymbolRaw | null {
  const broker = data.broker
  if (broker !== 'all' && broker !== 'dhan' && broker !== 'zerodha') return null
  return {
    periodKey: String(data.periodKey ?? ''),
    symbol: String(data.symbol ?? ''),
    symbolSlug: String(data.symbolSlug ?? ''),
    broker,
    lineCount: Number(data.lineCount ?? 0),
    turnover: Number(data.turnover ?? 0),
    brokerage: Number(data.brokerage ?? 0),
    stt: Number(data.stt ?? 0),
    exchReg: Number(data.exchReg ?? 0),
    igst: Number(data.igst ?? 0),
    tradePl: data.tradePl === null || data.tradePl === undefined ? null : Number(data.tradePl),
  }
}

function mergeSymbolPeriod(
  periodKey: string,
  symbol: string,
  byBroker: Partial<Record<ReportBroker, SymbolRaw>>,
  targetBroker: ReportBroker,
): SymbolPeriodRow | null {
  const primary = byBroker[targetBroker]
  if (!primary) return null

  const dhan = byBroker.dhan
  const zerodha = byBroker.zerodha

  let dhanCount = 0
  let zerodhaCount = 0
  if (targetBroker === 'all') {
    dhanCount = dhan?.lineCount ?? 0
    zerodhaCount = zerodha?.lineCount ?? 0
  } else if (targetBroker === 'dhan') {
    dhanCount = primary.lineCount
  } else {
    zerodhaCount = primary.lineCount
  }

  const totalChg = round2(
    primary.brokerage + primary.stt + primary.exchReg + primary.igst,
  )
  const tp = primary.tradePl
  const netPl = round2((tp ?? 0) - totalChg)

  return {
    periodKey,
    symbol,
    lineCount: primary.lineCount,
    dhanCount,
    zerodhaCount,
    turnover: round2(primary.turnover),
    brokerage: round2(primary.brokerage),
    stt: round2(primary.stt),
    exchReg: round2(primary.exchReg),
    igst: round2(primary.igst),
    totalChg,
    tradePl: tp,
    netPl,
  }
}

/** Per-symbol rollups from `reportsSymbol` (built by Import sync). */
export async function loadSymbolReportRows(
  granularity: ReportGranularity,
  targetBroker: ReportBroker,
): Promise<SymbolPeriodRow[]> {
  const col = collection(db, COL_SYMBOL)
  const q = query(col, where('granularity', '==', granularity))
  const snap = await getDocs(q)
  const byKey = new Map<string, Partial<Record<ReportBroker, SymbolRaw>>>()

  snap.forEach((docSnap) => {
    const raw = parseSymbol(docSnap.data() as Record<string, unknown>)
    if (!raw) return
    const key = `${raw.periodKey}\t${raw.symbolSlug}`
    let m = byKey.get(key)
    if (!m) {
      m = {}
      byKey.set(key, m)
    }
    m[raw.broker] = raw
  })

  const out: SymbolPeriodRow[] = []
  for (const [, m] of byKey) {
    const any = m.all ?? m.dhan ?? m.zerodha
    if (!any) continue
    const periodKey = any.periodKey
    const symbol = any.symbol
    const row = mergeSymbolPeriod(periodKey, symbol, m, targetBroker)
    if (row) out.push(row)
  }
  out.sort((a, b) => {
    const c = a.periodKey.localeCompare(b.periodKey)
    if (c !== 0) return c
    return a.symbol.localeCompare(b.symbol)
  })
  return out
}
