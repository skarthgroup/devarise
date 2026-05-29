export type EquitySegment = 'intraday' | 'delivery'

/**
 * Per-trade line estimates aligned with Zerodha-style contract note buckets.
 * GST (IGST) applies to brokerage + exchange + SEBI + clearing + IPFT — not STT/stamp.
 */
export interface TradeChargeBreakdown {
  turnover: number
  segment: EquitySegment
  brokerage: number
  exchangeTxn: number
  /** Usually 0 for cash equity. */
  clearing: number
  sebi: number
  stampDuty: number
  /** NSE IPFT — typically ₹0.0001 per ₹1 lakh turnover. */
  ipft: number
  stt: number
  centralGst: number
  stateGst: number
  integratedGst: number
  /** Legacy: same as integratedGst for table binding. */
  gst: number
  /** Exchange + clearing + SEBI + stamp + IPFT (non-brokerage, ex STT & GST). */
  otherRegulatory: number
  total: number
}
