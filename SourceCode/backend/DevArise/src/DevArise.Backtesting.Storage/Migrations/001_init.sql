-- Phase 1: minimal schema for backtesting runs + metadata.

CREATE TABLE IF NOT EXISTS instruments (
    instrument_id UUID PRIMARY KEY,
    symbol TEXT NOT NULL,
    exchange TEXT NULL,
    name TEXT NULL,
    created_utc TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_instruments_symbol_exchange
    ON instruments(symbol, COALESCE(exchange, ''));

CREATE TABLE IF NOT EXISTS backtest_runs (
    backtest_run_id UUID PRIMARY KEY,
    strategy_name TEXT NOT NULL,
    strategy_version TEXT NOT NULL,
    started_utc TIMESTAMPTZ NOT NULL,
    finished_utc TIMESTAMPTZ NULL,
    parameters_json TEXT NOT NULL,
    status TEXT NOT NULL,
    error TEXT NULL
);

CREATE INDEX IF NOT EXISTS ix_backtest_runs_started_utc
    ON backtest_runs(started_utc);

CREATE TABLE IF NOT EXISTS backtest_run_metrics (
    backtest_run_metric_id UUID PRIMARY KEY,
    backtest_run_id UUID NOT NULL REFERENCES backtest_runs(backtest_run_id) ON DELETE CASCADE,
    metric_key TEXT NOT NULL,
    metric_value DOUBLE PRECISION NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_backtest_run_metrics_run_key
    ON backtest_run_metrics(backtest_run_id, metric_key);

