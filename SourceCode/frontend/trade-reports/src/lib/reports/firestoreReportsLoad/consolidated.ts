import { collection, getDocs, query, where } from 'firebase/firestore'
import { db } from '../../firebase'
import type { DateBucketRow } from '../../orders/summaryTypes'
import type { ReportBroker, ReportGranularity } from '../reportTypes'

export const COL_CONSOLIDATED = 'reportsConsolidated'

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

type ConsolidatedRaw = {
  periodKey: string
  broker: ReportBroker
  lineCount: number
  uniqueSymbols: number
  turnover: number
  brokerage: number
  stt: number
  exchReg: number
  igst: number
  totalChargesEstimated: number
  /** Sum of `trading-charges` netAmount for this period, when any rows matched. */
  totalChargesImported: number | null
  tradePl: number | null
  netPl: number
}

function parseConsolidated(data: Record<string, unknown>): ConsolidatedRaw | null {
  const broker = data.broker
  if (broker !== 'all' && broker !== 'dhan' && broker !== 'zerodha') return null
  const ti = data.totalChargesImported
  return {
    periodKey: String(data.periodKey ?? ''),
    broker,
    lineCount: Number(data.lineCount ?? 0),
    uniqueSymbols: Number(data.uniqueSymbols ?? 0),
    turnover: Number(data.turnover ?? 0),
    brokerage: Number(data.brokerage ?? 0),
    stt: Number(data.stt ?? 0),
    exchReg: Number(data.exchReg ?? 0),
    igst: Number(data.igst ?? 0),
    totalChargesEstimated: Number(data.totalChargesEstimated ?? 0),
    totalChargesImported:
      ti === null || ti === undefined || Number.isNaN(Number(ti)) ? null : Number(ti),
    tradePl: data.tradePl === null || data.tradePl === undefined ? null : Number(data.tradePl),
    netPl: Number(data.netPl ?? 0),
  }
}

function mergeConsolidatedPeriod(
  periodKey: string,
  byBroker: Partial<Record<ReportBroker, ConsolidatedRaw>>,
  targetBroker: ReportBroker,
): DateBucketRow | null {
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

  const tradePl = primary.tradePl
  /** Align with consolidated doc: prefer imported daily charges when present (same basis as `netPl`). */
  const totalChg =
    primary.totalChargesImported !== null
      ? round2(primary.totalChargesImported)
      : round2(primary.totalChargesEstimated)

  return {
    dateKey: periodKey,
    lineCount: primary.lineCount,
    dhanCount,
    zerodhaCount,
    uniqueSymbols: primary.uniqueSymbols,
    turnover: round2(primary.turnover),
    brokerage: round2(primary.brokerage),
    stt: round2(primary.stt),
    exchReg: round2(primary.exchReg),
    igst: round2(primary.igst),
    totalChg,
    tradePl,
    netPl: round2(primary.netPl),
  }
}

/** Portfolio rollups from `reportsConsolidated` (built by Import sync). */
export async function loadConsolidatedReportRows(
  granularity: ReportGranularity,
  targetBroker: ReportBroker,
): Promise<DateBucketRow[]> {
  const col = collection(db, COL_CONSOLIDATED)
  const q = query(col, where('granularity', '==', granularity))
  const snap = await getDocs(q)
  const byPeriod = new Map<string, Partial<Record<ReportBroker, ConsolidatedRaw>>>()

  snap.forEach((docSnap) => {
    const raw = parseConsolidated(docSnap.data() as Record<string, unknown>)
    if (!raw) return
    const pk = raw.periodKey
    let m = byPeriod.get(pk)
    if (!m) {
      m = {}
      byPeriod.set(pk, m)
    }
    m[raw.broker] = raw
  })

  const out: DateBucketRow[] = []
  for (const [periodKey, m] of byPeriod) {
    const row = mergeConsolidatedPeriod(periodKey, m, targetBroker)
    if (row) out.push(row)
  }
  out.sort((a, b) => a.dateKey.localeCompare(b.dateKey))
  return out
}
