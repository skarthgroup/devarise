export type SymbolSummaryRow = {
  symbol: string
  brokerLabel: string
  brokerage: number
  stt: number
  exchReg: number
  igst: number
  totalChg: number
  tradePl: number | null
  netPl: number
}

export type VisibleSummaryTotals = {
  brokerage: number
  stt: number
  exchReg: number
  igst: number
  totalChg: number
  tradePl: number | null
  netPl: number
}

export type VisibleSummary = {
  count: number
  symbolRows: SymbolSummaryRow[]
  totals: VisibleSummaryTotals
}

export type DateBucketRow = {
  dateKey: string
  lineCount: number
  dhanCount: number
  zerodhaCount: number
  uniqueSymbols: number
  turnover: number
  brokerage: number
  stt: number
  exchReg: number
  igst: number
  totalChg: number
  tradePl: number | null
  netPl: number
}

/** One symbol within a calendar period (daily … all-time). */
export type SymbolPeriodRow = {
  periodKey: string
  symbol: string
  lineCount: number
  dhanCount: number
  zerodhaCount: number
  turnover: number
  brokerage: number
  stt: number
  exchReg: number
  igst: number
  totalChg: number
  tradePl: number | null
  netPl: number
}
