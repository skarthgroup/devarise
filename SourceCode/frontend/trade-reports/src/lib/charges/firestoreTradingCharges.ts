import { collection, doc, getDocs, query, where, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import type { DailyChargesBreakdown } from './dailyChargesImport'

const COLLECTION = 'trading-charges'

export type TradingChargesBroker = 'dhan' | 'zerodha'

/** Document id: `{yyyy-mm-dd}-{broker}` */
export function tradingChargesDocId(date: string, broker: TradingChargesBroker): string {
  return `${date}-${broker}`
}

export function dailyChargesToFirestoreData(
  row: DailyChargesBreakdown,
  broker: TradingChargesBroker,
): Record<string, unknown> {
  const id = tradingChargesDocId(row.date, broker)
  return {
    id,
    date: row.date,
    broker,
    brokerage: row.brokerage,
    exchangeCharges: row.exchangeCharges,
    clearingCharges: row.clearingCharges,
    cgst: row.cgst,
    sgst: row.sgst,
    igst: row.igst,
    gstTotal: row.gstTotal,
    stt: row.stt,
    sebi: row.sebi,
    stampDuty: row.stampDuty,
    txnCharges: row.txnCharges,
    otherCharges: row.otherCharges,
    netAmount: row.netAmount,
  }
}

/** Minimal row for report aggregation (sum imported charges by period). */
export type TradingChargeLite = {
  broker: TradingChargesBroker
  date: string
  netAmount: number
}

export function dailyChargesToTradingChargeLite(
  rows: DailyChargesBreakdown[],
  broker: TradingChargesBroker,
): TradingChargeLite[] {
  return rows.map((r) => ({
    broker,
    date: r.date,
    netAmount: r.netAmount,
  }))
}

export async function loadTradingChargesLiteFromFirestore(): Promise<TradingChargeLite[]> {
  const col = collection(db, COLLECTION)
  const snap = await getDocs(col)
  const out: TradingChargeLite[] = []
  snap.forEach((d) => {
    const x = d.data() as Record<string, unknown>
    const broker = x.broker
    const date = x.date
    if (broker !== 'dhan' && broker !== 'zerodha') return
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return
    out.push({
      broker,
      date,
      netAmount: Number(x.netAmount ?? 0),
    })
  })
  return out
}

export async function loadTradingChargesLiteForDateRange(
  minDate: string,
  maxDate: string,
): Promise<TradingChargeLite[]> {
  const col = collection(db, COLLECTION)
  const q = query(col, where('date', '>=', minDate), where('date', '<=', maxDate))
  const snap = await getDocs(q)
  const out: TradingChargeLite[] = []
  snap.forEach((d) => {
    const x = d.data() as Record<string, unknown>
    const broker = x.broker
    const date = x.date
    if (broker !== 'dhan' && broker !== 'zerodha') return
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return
    out.push({
      broker,
      date,
      netAmount: Number(x.netAmount ?? 0),
    })
  })
  return out
}

/** Merge per-year range loads (dedupe by date-broker). */
export async function loadTradingChargesForYears(years: number[]): Promise<TradingChargeLite[]> {
  const byKey = new Map<string, TradingChargeLite>()
  for (const y of years) {
    const rows = await loadTradingChargesLiteForDateRange(`${y}-01-01`, `${y}-12-31`)
    for (const c of rows) {
      byKey.set(`${c.date}-${c.broker}`, c)
    }
  }
  return [...byKey.values()]
}

/**
 * Upsert daily charge rows to `trading-charges` (doc id = date-broker). Batches of 500.
 */
export async function syncTradingChargesToFirestore(
  rows: DailyChargesBreakdown[],
  broker: TradingChargesBroker,
): Promise<void> {
  if (rows.length === 0) return
  const col = collection(db, COLLECTION)
  const maxBatch = 500
  for (let i = 0; i < rows.length; i += maxBatch) {
    const batch = writeBatch(db)
    for (const row of rows.slice(i, i + maxBatch)) {
      const id = tradingChargesDocId(row.date, broker)
      const ref = doc(col, id)
      batch.set(ref, dailyChargesToFirestoreData(row, broker))
    }
    await batch.commit()
  }
}
