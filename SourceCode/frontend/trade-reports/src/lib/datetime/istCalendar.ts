/** IST calendar date `yyyy-mm-dd` from an ISO timestamp. */
export function calendarDateIST(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
}

/** Seconds since local IST midnight for an ISO timestamp. */
export function secondsFromMidnightIST(iso: string): number {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 0
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(d)
  let h = 0
  let m = 0
  let s = 0
  for (const p of parts) {
    if (p.type === 'hour') h = parseInt(p.value, 10)
    if (p.type === 'minute') m = parseInt(p.value, 10)
    if (p.type === 'second') s = parseInt(p.value, 10)
  }
  return h * 3600 + m * 60 + s
}
