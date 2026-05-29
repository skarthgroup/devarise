import type { DateBucketRow, SymbolPeriodRow } from '../../orders/summaryTypes'
import type { ReportGranularity } from '../reportTypes'
import { quarterPeriodKey } from '../periodKeys'

function quarterOrder(pk: string): number {
  const m = pk.match(/^(\d{4})-Q([1-4])$/)
  if (!m) return -1
  return parseInt(m[1], 10) * 4 + parseInt(m[2], 10) - 1
}

/** Filter report rows by IST calendar date range (inclusive). Empty bounds = no bound. */
export function filterDateBucketRowsByIstRange(
  rows: DateBucketRow[],
  granularity: ReportGranularity,
  dateFrom: string,
  dateTo: string,
): DateBucketRow[] {
  if (!dateFrom && !dateTo) return rows
  const from = dateFrom || '0000-01-01'
  const to = dateTo || '9999-12-31'

  return rows.filter((r) => {
    const pk = r.dateKey
    switch (granularity) {
      case 'daily':
        return pk >= from && pk <= to
      case 'monthly': {
        const pf = from.slice(0, 7)
        const pt = to.slice(0, 7)
        return pk >= pf && pk <= pt
      }
      case 'yearly': {
        const yf = from.slice(0, 4)
        const yt = to.slice(0, 4)
        return pk >= yf && pk <= yt
      }
      case 'quarterly': {
        const qf = quarterOrder(quarterPeriodKey(from))
        const qt = quarterOrder(quarterPeriodKey(to))
        const q = quarterOrder(pk)
        return q >= qf && q <= qt
      }
      case 'allTime':
        return true
      default:
        return true
    }
  })
}

export function filterSymbolPeriodRowsByIstRange(
  rows: SymbolPeriodRow[],
  granularity: ReportGranularity,
  dateFrom: string,
  dateTo: string,
): SymbolPeriodRow[] {
  if (!dateFrom && !dateTo) return rows
  const from = dateFrom || '0000-01-01'
  const to = dateTo || '9999-12-31'

  return rows.filter((r) => {
    const pk = r.periodKey
    switch (granularity) {
      case 'daily':
        return pk >= from && pk <= to
      case 'monthly': {
        const pf = from.slice(0, 7)
        const pt = to.slice(0, 7)
        return pk >= pf && pk <= pt
      }
      case 'yearly': {
        const yf = from.slice(0, 4)
        const yt = to.slice(0, 4)
        return pk >= yf && pk <= yt
      }
      case 'quarterly': {
        const qf = quarterOrder(quarterPeriodKey(from))
        const qt = quarterOrder(quarterPeriodKey(to))
        const q = quarterOrder(pk)
        return q >= qf && q <= qt
      }
      case 'allTime':
        return true
      default:
        return true
    }
  })
}

export function sortDateBucketRows(
  rows: DateBucketRow[],
  dateSortDir: 'asc' | 'desc',
): DateBucketRow[] {
  const copy = [...rows]
  copy.sort((a, b) => {
    const c = a.dateKey.localeCompare(b.dateKey)
    return dateSortDir === 'asc' ? c : -c
  })
  return copy
}

export function sortSymbolPeriodRows(
  rows: SymbolPeriodRow[],
  dateSortDir: 'asc' | 'desc',
): SymbolPeriodRow[] {
  const copy = [...rows]
  copy.sort((a, b) => {
    const c = a.periodKey.localeCompare(b.periodKey)
    if (c !== 0) return dateSortDir === 'asc' ? c : -c
    return a.symbol.localeCompare(b.symbol)
  })
  return copy
}
