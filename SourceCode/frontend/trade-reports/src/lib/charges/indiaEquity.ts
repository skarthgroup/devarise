import type { OrderSource } from '../orders/types'
import type { EquitySegment, TradeChargeBreakdown } from './types'

/**
 * Zerodha-style NSE cash equity fee model (estimates per trade line).
 * - Exchange transaction charge: NSE cash 0.00307% of turnover (₹3.07 per ₹1 lakh per side) — Zerodha
 *   documents this as the current NSE rate (revised from the older ₹3.25/lakh).
 * - SEBI: ₹10 / crore of turnover ⇒ 1e-6 × turnover.
 * - IPFT (NSE): ₹0.0001 per ₹1 lakh turnover ⇒ 1e-9 × turnover (shown separately on notes).
 * - Stamp duty: buy-side placeholder (states differ; contract note uses your state’s slab).
 * - GST: 18% IGST on (brokerage + exchange + SEBI + clearing + IPFT) — not on STT/stamp.
 * Brokerage: intraday min(₹20, 0.03% × turnover) per line; delivery ₹0.
 *
 * Remaining gaps vs a Zerodha PDF: mixed BSE/NSE symbols, exact per-order brokerage stacking,
 * stamp state, and rounding (we round per line then sum). Filter to one broker to compare notes.
 */

const R = {
  /** ₹3.07 / ₹1,00,000 — https://zerodha.com/charges/ (NSE equity cash) */
  exchangeTxnRate: 3.07 / 100_000,
  sebiRate: 0.000001,
  /** Buy-side stamp placeholder — adjust per state if needed. */
  stampBuyRate: 0.00003,
  sttDeliverySell: 0.001,
  sttIntradaySell: 0.00025,
  brokerageIntradayCap: 20,
  brokerageIntradayPct: 0.0003,
  gstRate: 0.18,
  /** ₹0.0001 per ₹1 lakh = 1e-9 per ₹1 turnover. */
  ipftPerRupeeTurnover: 1e-9,
} as const

function inferSegment(
  source: OrderSource,
  dhanProduct: string | undefined,
  zerodhaMode: EquitySegment,
): EquitySegment {
  if (source === 'dhan') {
    const p = (dhanProduct ?? '').toUpperCase()
    if (p.includes('INTRADAY') || p.includes('MIS')) return 'intraday'
    if (p.includes('CNC') || p.includes('DELIVERY') || p.includes('MTF')) return 'delivery'
    return 'intraday'
  }
  return zerodhaMode
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export function computeTradeCharges(input: {
  source: OrderSource
  side: 'buy' | 'sell'
  quantity: number
  avgPrice: number
  dhanProduct?: string
  zerodhaEquityMode: EquitySegment
}): TradeChargeBreakdown {
  const turnover = Math.abs(input.quantity * input.avgPrice)
  const segment = inferSegment(input.source, input.dhanProduct, input.zerodhaEquityMode)

  const stt =
    segment === 'delivery'
      ? input.side === 'sell'
        ? turnover * R.sttDeliverySell
        : 0
      : input.side === 'sell'
        ? turnover * R.sttIntradaySell
        : 0

  const exchangeTxn = turnover * R.exchangeTxnRate
  const clearing = 0
  const sebi = turnover * R.sebiRate
  const stampDuty = input.side === 'buy' ? turnover * R.stampBuyRate : 0
  const ipft = turnover * R.ipftPerRupeeTurnover

  let brokerage = 0
  if (segment === 'intraday') {
    brokerage = Math.min(R.brokerageIntradayCap, turnover * R.brokerageIntradayPct)
  }

  const ipftR = round2(ipft)
  const gstTaxable = brokerage + exchangeTxn + sebi + clearing + ipftR
  const integratedGst = gstTaxable * R.gstRate
  const centralGst = 0
  const stateGst = 0

  const otherRegulatory = round2(exchangeTxn + clearing + sebi + stampDuty + ipftR)
  const total = round2(
    brokerage + stt + exchangeTxn + clearing + sebi + stampDuty + ipftR + integratedGst,
  )

  const igstR = round2(integratedGst)

  return {
    turnover: round2(turnover),
    segment,
    brokerage: round2(brokerage),
    stt: round2(stt),
    exchangeTxn: round2(exchangeTxn),
    clearing,
    sebi: round2(sebi),
    stampDuty: round2(stampDuty),
    ipft: ipftR,
    centralGst,
    stateGst,
    integratedGst: igstR,
    gst: igstR,
    otherRegulatory,
    total,
  }
}
