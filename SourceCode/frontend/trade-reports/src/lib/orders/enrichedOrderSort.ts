import { calendarDateIST, secondsFromMidnightIST } from '../datetime/istCalendar'
import type { EnrichedOrder } from './types'

/** Sort enriched order lines by IST date, then time within day, then id. */
export function compareEnrichedOrdersByDateThenTime(
  a: EnrichedOrder,
  b: EnrichedOrder,
  dateSortDir: 'asc' | 'desc',
  timeSortDir: 'asc' | 'desc',
): number {
  const da = calendarDateIST(a.at)
  const db = calendarDateIST(b.at)
  const dcmp = da.localeCompare(db)
  if (dcmp !== 0) return dateSortDir === 'asc' ? dcmp : -dcmp

  const sa = secondsFromMidnightIST(a.at)
  const sb = secondsFromMidnightIST(b.at)
  const scmp = sa - sb
  if (scmp !== 0) return timeSortDir === 'asc' ? scmp : -scmp

  const ta = new Date(a.at).getTime()
  const tb = new Date(b.at).getTime()
  const tcmp = ta - tb
  if (tcmp !== 0) return timeSortDir === 'asc' ? tcmp : -tcmp

  return a.id.localeCompare(b.id)
}
