import * as XLSX from 'xlsx'
import { readWorkbookFromArrayBuffer } from '../orders/parse'

/** One calendar day of levies (aggregated for Dhan; one sheet per day for Zerodha). */
export interface DailyChargesBreakdown {
  date: string
  brokerage: number
  exchangeCharges: number
  clearingCharges: number
  cgst: number
  sgst: number
  igst: number
  /** Dhan: GST column. Zerodha: CGST + SGST + IGST. */
  gstTotal: number
  stt: number
  sebi: number
  stampDuty: number
  /** Dhan “Txn Charges”; Zerodha folds into exchange / NSE charges on note. */
  txnCharges: number
  otherCharges: number
  /** Sum of brokerage + exch. + clearing + GST + STT + SEBI + stamp + txn + other (not read from file). */
  netAmount: number
}

/** Flip all levy amounts (Dhan file values are treated as outflows → negative in the app). */
export function negateDailyChargesBreakdown(row: DailyChargesBreakdown): DailyChargesBreakdown {
  return {
    date: row.date,
    brokerage: -row.brokerage,
    exchangeCharges: -row.exchangeCharges,
    clearingCharges: -row.clearingCharges,
    cgst: -row.cgst,
    sgst: -row.sgst,
    igst: -row.igst,
    gstTotal: -row.gstTotal,
    stt: -row.stt,
    sebi: -row.sebi,
    stampDuty: -row.stampDuty,
    txnCharges: -row.txnCharges,
    otherCharges: -row.otherCharges,
    netAmount: -row.netAmount,
  }
}

/** Total levies for the row; GST is counted once via `gstTotal` (not cgst+sgst+igst again). */
function totalLeviesFromParts(p: {
  brokerage: number
  exchangeCharges: number
  clearingCharges: number
  gstTotal: number
  stt: number
  sebi: number
  stampDuty: number
  txnCharges: number
  otherCharges: number
}): number {
  return (
    p.brokerage +
    p.exchangeCharges +
    p.clearingCharges +
    p.gstTotal +
    p.stt +
    p.sebi +
    p.stampDuty +
    p.txnCharges +
    p.otherCharges
  )
}

/**
 * Parses amounts from broker Excel exports: commas (1,23,456.78), ₹, spaces, (123.45) negatives.
 * Plain `Number("1,234.56")` is NaN — that was breaking net and other currency cells.
 */
function parseInrAmount(v: unknown): number {
  if (v === null || v === undefined) return 0
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'boolean') return 0

  let s = String(v).trim()
  if (!s) return 0

  let neg = false
  if (/^\(.*\)$/.test(s)) {
    neg = true
    s = s.slice(1, -1).trim()
  } else if (/^-/.test(s)) {
    neg = true
    s = s.replace(/^-/, '').trim()
  }

  s = s.replace(/₹/g, '').replace(/,/g, '').replace(/\s+/g, ' ').trim()
  const n = Number(s)
  if (!Number.isFinite(n)) return 0
  return neg ? -Math.abs(n) : n
}

function num(v: unknown): number {
  return parseInrAmount(v)
}

/**
 * Zerodha contract notes: INR is usually in column H (index 7), but merged cells can shift it.
 * Amount is almost always the last non-empty cell to the right of the label (column A).
 */
function zerodhaLevyAmount(row: unknown[]): number {
  for (let j = row.length - 1; j >= 1; j--) {
    const raw = row[j]
    if (raw === '' || raw === null || raw === undefined) continue
    const str = String(raw).trim()
    if (!str || str === '—' || str === '-') continue
    return parseInrAmount(raw)
  }
  return parseInrAmount(row[7])
}

function normalizeYmd(v: unknown): string {
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return v.toISOString().slice(0, 10)
  }
  if (typeof v === 'string') {
    const s = v.trim()
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
    if (/^\d{2}-\d{2}-\d{4}$/.test(s)) {
      const [dd, mm, yyyy] = s.split('-')
      return `${yyyy}-${mm}-${dd}`
    }
  }
  if (typeof v === 'number' && Number.isFinite(v)) {
    const epoch = Date.UTC(1899, 11, 30)
    const whole = Math.floor(v)
    return new Date(epoch + whole * 86400000).toISOString().slice(0, 10)
  }
  return ''
}

const DHAN_GLOBAL = 'Global Transactions'

/**
 * Dhan tax workbook: sheet **Global Transactions** — sum Brokerage, GST, STT, etc. by **Trade Date**.
 */
export function parseDhanChargesWorkbook(buf: ArrayBuffer): DailyChargesBreakdown[] {
  const wb = readWorkbookFromArrayBuffer(buf)
  if (!wb.SheetNames.includes(DHAN_GLOBAL)) {
    throw new Error(
      `Missing sheet "${DHAN_GLOBAL}". Use the Dhan tax/charges export (e.g. dhan-charges.xlsx).`,
    )
  }
  const ws = wb.Sheets[DHAN_GLOBAL]
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', raw: true }) as unknown[][]

  let headerIdx = -1
  let col: Record<string, number> = {}
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    if (!r || !r.length) continue
    const a = String(r[0] ?? '').trim()
    const b = String(r[1] ?? '').trim().toLowerCase()
    if (a === 'Sr.' && b.includes('trade date')) {
      headerIdx = i
      const hdr = r.map((c) => String(c ?? '').trim().toLowerCase())
      const find = (s: string) => hdr.findIndex((h) => h === s || h.includes(s))
      col = {
        date: find('trade date'),
        brokerage: find('brokerage'),
        gst: find('gst'),
        stt: find('stt'),
        txn: find('txn charges'),
        stamp: find('stamp duty'),
        sebi: find('sebi charges'),
        other: find('other charges'),
      }
      break
    }
  }
  if (headerIdx < 0 || col.date < 0) {
    throw new Error(`Could not find header row with Trade Date in "${DHAN_GLOBAL}".`)
  }

  type DayAgg = {
    brokerage: number
    exchangeCharges: number
    clearingCharges: number
    cgst: number
    sgst: number
    igst: number
    gst: number
    stt: number
    sebi: number
    stamp: number
    txn: number
    other: number
  }

  const emptyAgg = (): DayAgg => ({
    brokerage: 0,
    exchangeCharges: 0,
    clearingCharges: 0,
    cgst: 0,
    sgst: 0,
    igst: 0,
    gst: 0,
    stt: 0,
    sebi: 0,
    stamp: 0,
    txn: 0,
    other: 0,
  })

  const byDay = new Map<string, DayAgg>()

  function add(iso: string, patch: Partial<DayAgg>): void {
    if (!iso) return
    const prev = byDay.get(iso) ?? emptyAgg()
    byDay.set(iso, {
      brokerage: prev.brokerage + (patch.brokerage ?? 0),
      exchangeCharges: prev.exchangeCharges + (patch.exchangeCharges ?? 0),
      clearingCharges: prev.clearingCharges + (patch.clearingCharges ?? 0),
      cgst: prev.cgst + (patch.cgst ?? 0),
      sgst: prev.sgst + (patch.sgst ?? 0),
      igst: prev.igst + (patch.igst ?? 0),
      gst: prev.gst + (patch.gst ?? 0),
      stt: prev.stt + (patch.stt ?? 0),
      sebi: prev.sebi + (patch.sebi ?? 0),
      stamp: prev.stamp + (patch.stamp ?? 0),
      txn: prev.txn + (patch.txn ?? 0),
      other: prev.other + (patch.other ?? 0),
    })
  }

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i]
    if (!r || r.length < 5) continue
    const sr = r[0]
    if (typeof sr !== 'number' && String(sr ?? '').trim() === '') continue

    const iso = normalizeYmd(r[col.date])
    if (!iso) continue

    add(iso, {
      brokerage: col.brokerage >= 0 ? num(r[col.brokerage]) : 0,
      gst: col.gst >= 0 ? num(r[col.gst]) : 0,
      stt: col.stt >= 0 ? num(r[col.stt]) : 0,
      txn: col.txn >= 0 ? num(r[col.txn]) : 0,
      stamp: col.stamp >= 0 ? num(r[col.stamp]) : 0,
      sebi: col.sebi >= 0 ? num(r[col.sebi]) : 0,
      other: col.other >= 0 ? num(r[col.other]) : 0,
    })
  }

  const out: DailyChargesBreakdown[] = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => {
      const gstTotal = v.gst
      const brokerage = v.brokerage
      const exchangeCharges = v.exchangeCharges
      const clearingCharges = v.clearingCharges
      const stt = v.stt
      const sebi = v.sebi
      const stampDuty = v.stamp
      const txnCharges = v.txn
      const otherCharges = v.other
      return {
        date,
        brokerage,
        exchangeCharges,
        clearingCharges,
        cgst: v.cgst,
        sgst: v.sgst,
        igst: v.igst,
        gstTotal,
        stt,
        sebi,
        stampDuty,
        txnCharges,
        otherCharges,
        netAmount: totalLeviesFromParts({
          brokerage,
          exchangeCharges,
          clearingCharges,
          gstTotal,
          stt,
          sebi,
          stampDuty,
          txnCharges,
          otherCharges,
        }),
      }
    })

  return out.map(negateDailyChargesBreakdown)
}

function parseZerodhaLevyBlock(rows: unknown[][]): Omit<DailyChargesBreakdown, 'date'> {
  let brokerage = 0
  let exchangeCharges = 0
  let clearingCharges = 0
  let cgst = 0
  let sgst = 0
  let igst = 0
  let stt = 0
  let sebi = 0
  let stampDuty = 0

  for (const row of rows) {
    const label = String(row[0] ?? '').toLowerCase()
    const a = zerodhaLevyAmount(row)
    if (label.includes('taxable value of supply') && label.includes('brokerage')) brokerage = a
    else if (label.includes('exchange transaction charges')) exchangeCharges = a
    else if (label.includes('clearing charges')) clearingCharges = a
    else if (label.startsWith('cgst')) cgst = a
    else if (label.startsWith('sgst')) sgst = a
    else if (label.startsWith('igst')) igst = a
    else if (label.includes('securities transaction tax')) stt = a
    else if (label.includes('sebi turnover')) sebi = a
    else if (label.includes('stamp duty')) stampDuty = a
  }

  const gstTotal = cgst + sgst + igst
  const txnCharges = 0
  const otherCharges = 0
  return {
    brokerage,
    exchangeCharges,
    clearingCharges,
    cgst,
    sgst,
    igst,
    gstTotal,
    stt,
    sebi,
    stampDuty,
    txnCharges,
    otherCharges,
    netAmount: totalLeviesFromParts({
      brokerage,
      exchangeCharges,
      clearingCharges,
      gstTotal,
      stt,
      sebi,
      stampDuty,
      txnCharges,
      otherCharges,
    }),
  }
}

const ZERODHA_SHEET_DATE = /^(\d{2})-(\d{2})-(\d{4})$/

/**
 * Zerodha workbook: one sheet per **trade date** (dd-mm-yyyy), contract note with levy block at the bottom.
 */
export function parseZerodhaChargesWorkbook(buf: ArrayBuffer): DailyChargesBreakdown[] {
  const wb = readWorkbookFromArrayBuffer(buf)
  const dateSheets = wb.SheetNames.filter((n) => ZERODHA_SHEET_DATE.test(n.trim()))
  if (dateSheets.length === 0) {
    throw new Error(
      'No sheets named like dd-mm-yyyy. Use the Zerodha contract-note / charges workbook (e.g. zerodha-charges.xlsx).',
    )
  }

  const out: DailyChargesBreakdown[] = []
  for (const name of dateSheets.sort((a, b) => {
    const ma = a.trim().match(ZERODHA_SHEET_DATE)!
    const mb = b.trim().match(ZERODHA_SHEET_DATE)!
    const isoA = `${ma[3]}-${ma[2]}-${ma[1]}`
    const isoB = `${mb[3]}-${mb[2]}-${mb[1]}`
    return isoA.localeCompare(isoB)
  })) {
    const m = name.trim().match(ZERODHA_SHEET_DATE)!
    const date = `${m[3]}-${m[2]}-${m[1]}`
    const ws = wb.Sheets[name]
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', raw: true }) as unknown[][]
    const levies = parseZerodhaLevyBlock(rows)
    out.push({ date, ...levies })
  }
  return out
}

export function parseChargesWorkbook(buf: ArrayBuffer, broker: 'dhan' | 'zerodha'): DailyChargesBreakdown[] {
  return broker === 'dhan' ? parseDhanChargesWorkbook(buf) : parseZerodhaChargesWorkbook(buf)
}
