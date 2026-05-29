-- Phase 1: candle storage + simplify instrument uniqueness (single trading symbol key for now).

-- Replace expression-based uniqueness (hard to upsert against) with a simple per-symbol key for now.
DROP INDEX IF EXISTS ux_instruments_symbol_exchange;

CREATE UNIQUE INDEX IF NOT EXISTS ux_instruments_symbol
    ON instruments(symbol);

CREATE TABLE IF NOT EXISTS candles (
    candle_id UUID PRIMARY KEY,
    instrument_id UUID NOT NULL REFERENCES instruments(instrument_id) ON DELETE CASCADE,
    timeframe TEXT NOT NULL,
    ts_utc TIMESTAMPTZ NOT NULL,
    open DOUBLE PRECISION NOT NULL,
    high DOUBLE PRECISION NOT NULL,
    low DOUBLE PRECISION NOT NULL,
    close DOUBLE PRECISION NOT NULL,
    volume DOUBLE PRECISION NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'yahoo'
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_candles_instrument_timeframe_ts
    ON candles(instrument_id, timeframe, ts_utc);

CREATE INDEX IF NOT EXISTS ix_candles_instrument_timeframe_ts
    ON candles(instrument_id, timeframe, ts_utc);
