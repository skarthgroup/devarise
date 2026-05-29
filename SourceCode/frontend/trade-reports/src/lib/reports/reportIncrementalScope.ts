/** IST calendar years (e.g. 2026) spanned by `yyyy-mm-dd` keys. */
export function yearsFromIstDateKeys(keys: string[]): number[] {
  const ys = new Set<number>()
  for (const k of keys) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue
    ys.add(parseInt(k.slice(0, 4), 10))
  }
  return [...ys].sort((a, b) => a - b)
}
