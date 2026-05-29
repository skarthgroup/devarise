import type { ReportGranularity } from './reportTypes'

/** Single period key for all-time rollups (matches `REPORT_ALL_TIME_KEY` in computeDateBuckets). */
export const REPORT_ALL_TIME_PERIOD_KEY = '__all__'

/** `YYYY-MM` from IST calendar date `YYYY-MM-DD`. */
export function monthPeriodKey(istYmd: string): string {
  return istYmd.slice(0, 7)
}

/** Calendar quarter: `2026-Q1` … `Q4` (Jan–Mar, Apr–Jun, Jul–Sep, Oct–Dec). */
export function quarterPeriodKey(istYmd: string): string {
  const y = istYmd.slice(0, 4)
  const m = parseInt(istYmd.slice(5, 7), 10)
  if (Number.isNaN(m)) return `${y}-Q1`
  const q = m <= 3 ? 1 : m <= 6 ? 2 : m <= 9 ? 3 : 4
  return `${y}-Q${q}`
}

export function yearPeriodKey(istYmd: string): string {
  return istYmd.slice(0, 4)
}

export function periodKeysForIstDate(istYmd: string): { granularity: ReportGranularity; periodKey: string }[] {
  return [
    { granularity: 'daily', periodKey: istYmd },
    { granularity: 'monthly', periodKey: monthPeriodKey(istYmd) },
    { granularity: 'quarterly', periodKey: quarterPeriodKey(istYmd) },
    { granularity: 'yearly', periodKey: yearPeriodKey(istYmd) },
  ]
}

/** Whether a `YYYY-MM-DD` charge/trade date belongs to a rollup period. */
export function dateMatchesPeriod(
  istYmd: string,
  granularity: ReportGranularity,
  periodKey: string,
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(istYmd)) return false
  switch (granularity) {
    case 'daily':
      return istYmd === periodKey
    case 'monthly':
      return istYmd.slice(0, 7) === periodKey
    case 'yearly':
      return istYmd.slice(0, 4) === periodKey
    case 'quarterly':
      return quarterPeriodKey(istYmd) === periodKey
    case 'allTime':
      return periodKey === REPORT_ALL_TIME_PERIOD_KEY
    default:
      return false
  }
}
