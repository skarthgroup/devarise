export type ReportGranularity = 'daily' | 'monthly' | 'quarterly' | 'yearly' | 'allTime'

/** Per-broker rollup plus `all` when merging both sources. */
export type ReportBroker = 'dhan' | 'zerodha' | 'all'
