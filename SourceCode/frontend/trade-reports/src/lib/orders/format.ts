import type { ReportPeriodBucket } from './computeDateBuckets'
import { REPORT_ALL_TIME_KEY } from './computeDateBuckets'

const fmtDate = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

const fmtTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
})

export function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return fmtDate.format(d)
}

export function formatTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return fmtTime.format(d)
}

export function formatDateFromKey(dateKey: string): string {
  const d = new Date(`${dateKey}T12:00:00+05:30`)
  if (Number.isNaN(d.getTime())) return dateKey
  return fmtDate.format(d)
}

export function formatQty(n: number): string {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 4 }).format(n)
}

export function formatInr(n: number): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)
}

export function formatPosition(n: number): string {
  if (n === 0) return '0'
  const s = formatQty(Math.abs(n))
  return n > 0 ? `+${s}` : `-${s}`
}

/** Display label for a period row key (matches `computePeriodAggregateRows` / symbol-period keys). */
export function formatReportPeriodLabel(dateKey: string, bucket: ReportPeriodBucket): string {
  if (bucket === 'allTime' || dateKey === REPORT_ALL_TIME_KEY) return 'All time'
  if (bucket === 'daily') return formatDateFromKey(dateKey)
  if (bucket === 'monthly') {
    if (!/^\d{4}-\d{2}$/.test(dateKey)) return dateKey
    const d = new Date(`${dateKey}-01T12:00:00+05:30`)
    if (Number.isNaN(d.getTime())) return dateKey
    return new Intl.DateTimeFormat('en-IN', {
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    }).format(d)
  }
  if (bucket === 'quarterly') {
    const m = dateKey.match(/^(\d{4})-Q([1-4])$/)
    if (!m) return dateKey
    return `Q${m[2]} ${m[1]}`
  }
  if (bucket === 'yearly') return dateKey
  return dateKey
}
