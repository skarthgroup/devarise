import type { ReportPeriodBucket } from './computeDateBuckets'
import type { OrderSource } from './types'
import type { ReportBroker, ReportGranularity } from '../reports/reportTypes'

/** Home main table: order lines or aggregated reports. */
export type ReportViewMode =
  | 'order'
  | 'daily'
  | 'month'
  | 'quarter'
  | 'year'
  | 'allTime'
  | 'dailySymbol'
  | 'monthlySymbol'
  | 'quarterlySymbol'
  | 'yearlySymbol'
  | 'allTimeSymbol'

export const PERIOD_REPORT_MODES: ReportViewMode[] = [
  'daily',
  'month',
  'quarter',
  'year',
  'allTime',
]

export const SYMBOL_PERIOD_REPORT_MODES: ReportViewMode[] = [
  'dailySymbol',
  'monthlySymbol',
  'quarterlySymbol',
  'yearlySymbol',
  'allTimeSymbol',
]

export function isPeriodReportMode(m: ReportViewMode): boolean {
  return PERIOD_REPORT_MODES.includes(m)
}

export function isSymbolPeriodReportMode(m: ReportViewMode): boolean {
  return SYMBOL_PERIOD_REPORT_MODES.includes(m)
}

export function reportViewModeToPeriodBucket(mode: ReportViewMode): ReportPeriodBucket | null {
  switch (mode) {
    case 'daily':
    case 'dailySymbol':
      return 'daily'
    case 'month':
    case 'monthlySymbol':
      return 'monthly'
    case 'quarter':
    case 'quarterlySymbol':
      return 'quarterly'
    case 'year':
    case 'yearlySymbol':
      return 'yearly'
    case 'allTime':
    case 'allTimeSymbol':
      return 'allTime'
    default:
      return null
  }
}

/** Maps Home broker filter to report document `broker` field. */
export function homeFilterToReportBroker(f: 'all' | OrderSource): ReportBroker {
  return f
}

/**
 * Firestore `reportsConsolidated` / `reportsSymbol` granularity (Import sync).
 * `null` for order mode only.
 */
export function reportViewModeToFirestoreGranularity(mode: ReportViewMode): ReportGranularity | null {
  switch (mode) {
    case 'daily':
    case 'dailySymbol':
      return 'daily'
    case 'month':
    case 'monthlySymbol':
      return 'monthly'
    case 'quarter':
    case 'quarterlySymbol':
      return 'quarterly'
    case 'year':
    case 'yearlySymbol':
      return 'yearly'
    case 'allTime':
    case 'allTimeSymbol':
      return 'allTime'
    default:
      return null
  }
}

export function reportPeriodColumnTitle(mode: ReportViewMode): string {
  switch (mode) {
    case 'daily':
    case 'dailySymbol':
      return 'Date (IST)'
    case 'month':
    case 'monthlySymbol':
      return 'Month (IST)'
    case 'quarter':
    case 'quarterlySymbol':
      return 'Quarter (IST)'
    case 'year':
    case 'yearlySymbol':
      return 'Year (IST)'
    case 'allTime':
    case 'allTimeSymbol':
      return 'Period'
    default:
      return 'Period'
  }
}
