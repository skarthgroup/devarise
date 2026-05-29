import * as XLSX from 'xlsx'
import { formatDate, formatTime } from '../orders/format'
import type { DateBucketRow, SymbolPeriodRow, VisibleSummary } from '../orders/summaryTypes'
import type { EnrichedOrder } from '../orders/types'

/** Matches footer net P/L in VisibleRecordsSummary (order / symbol-period). */
function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export type HomeExcelSummaryExport =
  | {
      kind: 'bySymbol'
      summary: VisibleSummary
      importedChargesTotal: number | null
    }
  | {
      kind: 'periodTotals'
      summary: VisibleSummary
      showChargeBreakdown: boolean
    }

function summarySheetBySymbol(summary: VisibleSummary, importedChargesTotal: number | null): XLSX.WorkSheet {
  const netPl =
    importedChargesTotal !== null
      ? round2((summary.totals.tradePl ?? 0) + importedChargesTotal)
      : null
  const aoa: (string | number | null)[][] = [
    ['Visible records summary'],
    ['Filtered order lines', summary.count],
    [],
    ['Symbol', 'Dhan / Zerodha', 'Trade P/L', 'Total chg. (imported)', 'Net P/L'],
    ...summary.symbolRows.map((s) => [s.symbol, s.brokerLabel, s.tradePl, '', '']),
    ['Total', '', summary.totals.tradePl, importedChargesTotal, netPl],
  ]
  return XLSX.utils.aoa_to_sheet(aoa)
}

function summarySheetPeriod(summary: VisibleSummary, showChargeBreakdown: boolean): XLSX.WorkSheet {
  const t = summary.totals
  if (showChargeBreakdown) {
    const aoa: (string | number | null)[][] = [
      ['Visible records summary'],
      ['Filtered order lines', summary.count],
      [],
      ['Brokerage', 'STT', 'Exch / reg.', 'IGST', 'Total chg.', 'Trade P/L', 'Net P/L'],
      [t.brokerage, t.stt, t.exchReg, t.igst, t.totalChg, t.tradePl, t.netPl],
    ]
    return XLSX.utils.aoa_to_sheet(aoa)
  }
  const aoa: (string | number | null)[][] = [
    ['Visible records summary'],
    ['Filtered order lines', summary.count],
    [],
    ['Total chg.', 'Trade P/L', 'Net P/L'],
    [t.totalChg, t.tradePl, t.netPl],
  ]
  return XLSX.utils.aoa_to_sheet(aoa)
}

function safeFileSegment(name: string): string {
  return name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/\s+/g, '_').slice(0, 120)
}

function sheetTitle(name: string): string {
  const t = name.replace(/[[\]:*?/\\]/g, ' ').trim() || 'Data'
  return t.length > 31 ? t.slice(0, 31) : t
}

function stamp(): string {
  return new Date().toISOString().slice(0, 10)
}

function ordersToSheet(rows: EnrichedOrder[]): XLSX.WorkSheet {
  const data = rows.map((o) => ({
    'Date (IST)': formatDate(o.at),
    'Time (IST)': formatTime(o.at),
    'Timestamp (ISO)': o.at,
    Source: o.source,
    Symbol: o.symbol,
    Side: o.side,
    Quantity: o.quantity,
    'Avg price': o.avgPrice,
    Position: o.position,
    'Order type': o.orderType,
    'Trade P/L': o.profitLoss,
    'Order ID': o.orderId ?? '',
    Product: o.product ?? '',
  }))
  return XLSX.utils.json_to_sheet(data)
}

function periodRowsToSheet(rows: DateBucketRow[], formatPeriodKey: (k: string) => string): XLSX.WorkSheet {
  const data = rows.map((r) => ({
    'Period label': formatPeriodKey(r.dateKey),
    'Period key': r.dateKey,
    Orders: r.lineCount,
    'Dhan lines': r.dhanCount,
    'Zerodha lines': r.zerodhaCount,
    'Unique symbols': r.uniqueSymbols,
    Turnover: r.turnover,
    Brokerage: r.brokerage,
    STT: r.stt,
    'Exchange / regulatory': r.exchReg,
    IGST: r.igst,
    'Total charges': r.totalChg,
    'Trade P/L': r.tradePl,
    'Net P/L': r.netPl,
  }))
  return XLSX.utils.json_to_sheet(data)
}

function symbolPeriodToSheet(rows: SymbolPeriodRow[], formatPeriodKey: (k: string) => string): XLSX.WorkSheet {
  const data = rows.map((r) => ({
    'Period label': formatPeriodKey(r.periodKey),
    'Period key': r.periodKey,
    Symbol: r.symbol,
    Orders: r.lineCount,
    'Dhan lines': r.dhanCount,
    'Zerodha lines': r.zerodhaCount,
    Turnover: r.turnover,
    Brokerage: r.brokerage,
    STT: r.stt,
    'Exchange / regulatory': r.exchReg,
    IGST: r.igst,
    'Total charges': r.totalChg,
    'Trade P/L': r.tradePl,
    'Net P/L': r.netPl,
  }))
  return XLSX.utils.json_to_sheet(data)
}

type HomeExcelArgsBase = { fileStem: string; summary?: HomeExcelSummaryExport }

export function downloadHomeExcel(
  args:
    | ({ mode: 'order'; rows: EnrichedOrder[] } & HomeExcelArgsBase)
    | ({
        mode: 'period'
        rows: DateBucketRow[]
        formatPeriodKey: (k: string) => string
      } & HomeExcelArgsBase)
    | ({
        mode: 'symbolPeriod'
        rows: SymbolPeriodRow[]
        formatPeriodKey: (k: string) => string
      } & HomeExcelArgsBase),
): void {
  const wb = XLSX.utils.book_new()
  let sheet: XLSX.WorkSheet
  let sheetName: string

  if (args.mode === 'order') {
    sheet = ordersToSheet(args.rows)
    sheetName = 'Orders'
  } else if (args.mode === 'period') {
    sheet = periodRowsToSheet(args.rows, args.formatPeriodKey)
    sheetName = 'By period'
  } else {
    sheet = symbolPeriodToSheet(args.rows, args.formatPeriodKey)
    sheetName = 'By symbol & period'
  }

  XLSX.utils.book_append_sheet(wb, sheet, sheetTitle(sheetName))

  if (args.summary) {
    const sumSheet =
      args.summary.kind === 'bySymbol'
        ? summarySheetBySymbol(args.summary.summary, args.summary.importedChargesTotal)
        : summarySheetPeriod(args.summary.summary, args.summary.showChargeBreakdown)
    XLSX.utils.book_append_sheet(wb, sumSheet, sheetTitle('Summary'))
  }

  const stem = safeFileSegment(args.fileStem)
  XLSX.writeFile(wb, `trade-reports_${stem}_${stamp()}.xlsx`)
}
