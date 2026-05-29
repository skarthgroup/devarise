import * as XLSX from 'xlsx'
import { orderLineId } from './orderLineId'
import type { NormalizedOrder, OrderSource } from './types'

function excelSerialToDate(serial: number): Date {
  const ssf = (XLSX as { SSF?: { parse_date_code: (n: number) => unknown } }).SSF
  if (ssf && typeof ssf.parse_date_code === 'function') {
    const p = ssf.parse_date_code(serial) as {
      y: number
      m: number
      d: number
      H?: number
      M?: number
      S?: number
    } | null
    if (p && typeof p.y === 'number') {
      const sec = p.S ?? 0
      return new Date(p.y, p.m - 1, p.d, p.H ?? 0, p.M ?? 0, Math.floor(sec), Math.round((sec % 1) * 1000))
    }
  }
  // Node (xlsx.mjs) often ships without SSF; approximate OA date + time fraction.
  const epoch = new Date(1899, 11, 30).getTime()
  return new Date(epoch + serial * 86400000)
}

function dhanRowDateTime(row: Record<string, unknown>): Date {
  const dateRaw = row['Date']
  const timeRaw = row['Time']
  const d = typeof dateRaw === 'number' ? dateRaw : Number(dateRaw)
  const t = typeof timeRaw === 'number' ? timeRaw : Number(timeRaw)
  if (!Number.isFinite(d)) return new Date(NaN)
  const serial = Math.floor(d) + (Number.isFinite(t) ? t : 0)
  return excelSerialToDate(serial)
}

function parseSide(raw: unknown): 'buy' | 'sell' {
  const s = String(raw ?? '').trim().toLowerCase()
  if (s === 'sell' || s === 'sl' || s.startsWith('sell')) return 'sell'
  return 'buy'
}

/** Dhan export: one row per trade; we treat each as an order line. */
export function parseDhanRows(rows: Record<string, unknown>[]): NormalizedOrder[] {
  const out: NormalizedOrder[] = []
  for (const row of rows) {
    const status = String(row['Status'] ?? '').trim()
    if (status && status.toLowerCase() !== 'traded') continue

    const symbol = String(row['Name'] ?? '').trim()
    if (!symbol) continue

    const qty = Number(row['Quantity/Lot'])
    const price = Number(row['Trade Price'])
    if (!Number.isFinite(qty) || !Number.isFinite(price)) continue

    const at = dhanRowDateTime(row)
    if (Number.isNaN(at.getTime())) continue

    const side = parseSide(row['Buy/Sell'])
    const orderKind = String(row['Order'] ?? '').trim()

    const atIso = at.toISOString()
    out.push({
      id: orderLineId(atIso, symbol, 'dhan', qty, price),
      source: 'dhan',
      symbol,
      side,
      quantity: qty,
      price,
      at: atIso,
      product: orderKind || undefined,
    })
  }
  return out
}

/** Zerodha tradebook: one row per fill — each fill becomes one normalized order line. */
export function parseZerodhaRows(rows: Record<string, unknown>[]): NormalizedOrder[] {
  const out: NormalizedOrder[] = []
  for (const row of rows) {
    const symbol = String(row['Symbol'] ?? '').trim()
    if (!symbol) continue

    const qty = Number(row['Quantity'])
    const price = Number(row['Price'])
    if (!Number.isFinite(qty) || !Number.isFinite(price)) continue

    const exec = row['Order Execution Time']
    let at: Date
    if (exec instanceof Date) {
      at = exec
    } else if (typeof exec === 'string' && exec.length > 0) {
      at = new Date(exec)
    } else {
      const td = row['Trade Date']
      at = td instanceof Date ? td : new Date(String(td ?? ''))
    }
    if (Number.isNaN(at.getTime())) continue

    const side = parseSide(row['Trade Type'])

    const tradeId = row['Trade ID'] != null ? String(row['Trade ID']) : undefined
    const orderId = row['Order ID'] != null ? String(row['Order ID']) : undefined

    const atIso = at.toISOString()
    out.push({
      id: orderLineId(atIso, symbol, 'zerodha', qty, price),
      source: 'zerodha',
      symbol,
      side,
      quantity: qty,
      price,
      at: atIso,
      tradeId,
      orderId,
    })
  }
  return out
}

export function parseWorkbookToRows(wb: XLSX.WorkBook): Record<string, unknown>[] {
  const name = wb.SheetNames[0]
  if (!name) return []
  const ws = wb.Sheets[name]
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '', raw: true })
}

export function parseWorkbook(wb: XLSX.WorkBook, source: OrderSource): NormalizedOrder[] {
  const rows = parseWorkbookToRows(wb)
  return source === 'dhan' ? parseDhanRows(rows) : parseZerodhaRows(rows)
}

export function readWorkbookFromArrayBuffer(buf: ArrayBuffer): XLSX.WorkBook {
  return XLSX.read(buf, { type: 'array', cellDates: false, raw: true })
}
