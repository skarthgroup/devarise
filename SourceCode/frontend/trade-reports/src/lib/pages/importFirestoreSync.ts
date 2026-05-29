import type { DailyChargesBreakdown } from '../charges/dailyChargesImport'
import { loadTradingChargesForYears, syncTradingChargesToFirestore } from '../charges/firestoreTradingCharges'
import { loadOrdersForCalendarYears, syncEnrichedOrdersToFirestore } from '../orders/firestoreOrders'
import { rebuildFirestoreReportsFromImportSnapshot } from '../reports/firestoreReportsSync'
import { yearsFromIstDateKeys } from '../reports/reportIncrementalScope'
import type { EnrichedOrder, OrderSource } from '../orders/types'
import { calendarDateIST } from '../datetime/istCalendar'

export type ImportSyncBroker = 'dhan' | 'zerodha'

export async function syncTradeImportToFirestore(orders: EnrichedOrder[]): Promise<{
  orderCount: number
  consolidatedCount: number
  symbolCount: number
}> {
  const istDateKeys = [...new Set(orders.map((o) => calendarDateIST(o.at)).filter(Boolean))]
  const years = yearsFromIstDateKeys(istDateKeys)
  await syncEnrichedOrdersToFirestore(orders)
  const chargesForReports =
    years.length > 0 ? await loadTradingChargesForYears(years) : []
  const rep = await rebuildFirestoreReportsFromImportSnapshot({
    orders,
    tradingCharges: chargesForReports,
  })
  return {
    orderCount: orders.length,
    consolidatedCount: rep.consolidatedCount,
    symbolCount: rep.symbolCount,
  }
}

export async function syncChargesImportToFirestore(
  chargeRows: DailyChargesBreakdown[],
  broker: ImportSyncBroker,
): Promise<{
  dayCount: number
  consolidatedCount: number
  symbolCount: number
}> {
  const istDateKeys = [...new Set(chargeRows.map((r) => r.date))]
  const years = yearsFromIstDateKeys(istDateKeys)
  await syncTradingChargesToFirestore(chargeRows, broker as OrderSource)
  const ordersForReports =
    years.length > 0 ? await loadOrdersForCalendarYears(years) : []
  const chargesForReports =
    years.length > 0 ? await loadTradingChargesForYears(years) : []
  const rep = await rebuildFirestoreReportsFromImportSnapshot({
    orders: ordersForReports,
    tradingCharges: chargesForReports,
  })
  return {
    dayCount: chargeRows.length,
    consolidatedCount: rep.consolidatedCount,
    symbolCount: rep.symbolCount,
  }
}

export function formatImportSyncPermissionHint(
  lastWasCharges: boolean,
  rawMessage: string,
): string {
  const rulesHint =
    lastWasCharges ? 'trading-charges and reports collections' : 'orders and reports collections'
  return rawMessage.includes('permission') || rawMessage.includes('Permission')
    ? `${rawMessage} Deploy updated firestore.rules (allow validated writes to ${rulesHint}) if you have not.`
    : rawMessage
}
