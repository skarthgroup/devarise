import type { ReportPeriodBucket } from '../orders/computeDateBuckets'
import {
  filterDateBucketRowsByIstRange,
  filterSymbolPeriodRowsByIstRange,
  sortDateBucketRows,
  sortSymbolPeriodRows,
} from '../reports/firestoreReportsLoad'
import { isSymbolPeriodReportMode, type ReportViewMode } from '../orders/reportViewModes'
import type { DateBucketRow, SymbolPeriodRow } from '../orders/summaryTypes'
import type { ReportGranularity } from '../reports/reportTypes'

/** Portfolio period rows from `reportsConsolidated` only (filtered by IST range and date sort). */
export function buildHomeAggregatePeriodRows(params: {
  rowViewMode: ReportViewMode
  reportPeriodBucket: ReportPeriodBucket | null
  firestoreGranularity: ReportGranularity | null
  dateSortDir: 'asc' | 'desc'
  dateFrom: string
  dateTo: string
  firestorePeriodRows: DateBucketRow[]
}): DateBucketRow[] {
  const {
    rowViewMode,
    reportPeriodBucket,
    firestoreGranularity,
    dateSortDir,
    dateFrom,
    dateTo,
    firestorePeriodRows,
  } = params

  if (rowViewMode === 'order' || isSymbolPeriodReportMode(rowViewMode)) return []
  if (!reportPeriodBucket) return []
  const g = firestoreGranularity
  if (!g) return []
  let rows = filterDateBucketRowsByIstRange(firestorePeriodRows, g, dateFrom, dateTo)
  rows = sortDateBucketRows(rows, dateSortDir)
  return rows
}

/** Symbol-period rows from `reportsSymbol` only (optional symbol text filter, IST range, sort). */
export function buildHomeAggregateSymbolRows(params: {
  rowViewMode: ReportViewMode
  reportPeriodBucket: ReportPeriodBucket | null
  firestoreGranularity: ReportGranularity | null
  dateSortDir: 'asc' | 'desc'
  symbolFilter: string
  dateFrom: string
  dateTo: string
  firestoreSymbolRows: SymbolPeriodRow[]
}): SymbolPeriodRow[] {
  const {
    rowViewMode,
    reportPeriodBucket,
    firestoreGranularity,
    dateSortDir,
    symbolFilter,
    dateFrom,
    dateTo,
    firestoreSymbolRows,
  } = params

  if (!isSymbolPeriodReportMode(rowViewMode)) return []
  if (!reportPeriodBucket) return []
  const g = firestoreGranularity
  if (!g) return []
  let rows = firestoreSymbolRows
  const sym = symbolFilter.trim().toLowerCase()
  if (sym) rows = rows.filter((r) => r.symbol.toLowerCase().includes(sym))
  rows = filterSymbolPeriodRowsByIstRange(rows, g, dateFrom, dateTo)
  rows = sortSymbolPeriodRows(rows, dateSortDir)
  return rows
}
