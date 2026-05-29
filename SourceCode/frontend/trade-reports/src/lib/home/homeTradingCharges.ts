import { loadTradingChargesLiteForDateRange } from '../charges/firestoreTradingCharges'
import { calendarDateIST } from '../datetime/istCalendar'
import type { EnrichedOrder, OrderSource } from '../orders/types'

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * IST date bounds for the visible orders + optional filters.
 * Uses filter dates when set; otherwise min/max of `visible` trade dates.
 */
export function istDateRangeForVisible(
  visible: EnrichedOrder[],
  dateFrom: string,
  dateTo: string,
): { min: string; max: string } | null {
  const keys = visible.map((o) => calendarDateIST(o.at)).filter(Boolean)
  if (keys.length === 0) return null
  keys.sort()
  const fromVis = keys[0]!
  const toVis = keys[keys.length - 1]!
  const min = dateFrom || fromVis
  const max = dateTo || toVis
  if (!min || !max) return null
  return { min, max }
}

/**
 * Sum `netAmount` from `trading-charges` for [min, max] and broker filter (`all` = both).
 */
export async function sumImportedTradingChargesForHome(
  filter: 'all' | OrderSource,
  dateFrom: string,
  dateTo: string,
  visible: EnrichedOrder[],
): Promise<number> {
  const range = istDateRangeForVisible(visible, dateFrom, dateTo)
  if (!range) return 0
  const rows = await loadTradingChargesLiteForDateRange(range.min, range.max)
  let sum = 0
  for (const r of rows) {
    if (filter === 'all' || r.broker === filter) sum += r.netAmount
  }
  return round2(sum)
}
