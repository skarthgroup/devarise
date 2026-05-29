# Backtesting: data stack (reference)

This document records the **recommended “sane” path** for Devarise backtesting: strong foundations without unnecessary complexity on day one, with a clear upgrade path as data volume and requirements grow.

For live market data wiring, see [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## Goals

- **Reproducible** backtests: same inputs + same code → same outputs.
- **Separation of concerns**: historical bars, execution simulation, and bookkeeping live in sensible places.
- **One machine** is enough to start; avoid running many databases before you have a working bar → strategy → PnL loop.

---

## The stack (phased)

### Phase 1 — Start here

| Piece | Role |
|--------|------|
| **PostgreSQL** | Single primary datastore: instruments, **backtest run** metadata (parameters, strategy version, timestamps), **orders / fills / positions** (if you model them in SQL), and **summary metrics**. Optional: store candles in normal tables while data is still small. |
| **Backtest engine in application code** (e.g. C#) | Load bars for a time range (from DB and/or files), advance time in order, apply **fees / slippage**, produce **trade log + equity curve**. Avoid hitting the database on every bar inside the hot loop. |

**Redis** (already used by the market data worker) stays suited to **live** streams and caching. It is **not** the primary place for years of historical OHLC or formal backtest results.

### Phase 2 — When candle volume or query patterns demand it

| Piece | Role |
|--------|------|
| **TimescaleDB** | A **PostgreSQL extension** for time-series workloads (hypertables, retention, compression, efficient time-range scans). Install on the **same** PostgreSQL server; use hypertables for **high-volume candle (or tick) history**. This is *not* a second database product to learn in parallel with Postgres—it extends Postgres. |

Add Timescale when you notice slow time-range queries, large tables, or a need for retention/compression policies—not as a prerequisite before your first successful backtest.

### Phase 3 — When history is large or you want cheap cold storage

| Piece | Role |
|--------|------|
| **Parquet** | A **columnar file format** (not a server). Archive or exchange historical bars as files (often partitioned by symbol / date). PostgreSQL (or your app) stores **pointers + coverage** (path, date range, checksum). |

### Phase 4 — When analytics over files dominates

| Piece | Role |
|--------|------|
| **DuckDB** | Embedded **analytics** engine; excellent for scanning **Parquet** and CSV with SQL. Use for research queries, aggregates, or ad hoc analysis. The core **simulation** (strategy + order state machine) may still live in your app unless you deliberately push logic into SQL. |

---

## How this relates to “Postgres + Timescale + Parquet + DuckDB” advice

Some recommendations list **PostgreSQL for orders**, **TimescaleDB for market data**, **Parquet for history**, and **DuckDB for backtesting** as separate boxes.

- **TimescaleDB** normally means **Postgres + extension**, not “a second Postgres competitor” on the same laptop unless you *choose* two isolated clusters for operations (usually overkill early on).
- **Parquet** is **files**, not something you “install” like a database server.
- **DuckDB** is optional **analytics** over those files (or exports), not a replacement for storing **orders** and **run metadata** if you want one relational source of truth.

The **sane** approach is: **one Postgres** → grow features **inside** that server (including Timescale when needed) → add **Parquet** for cold/archive → add **DuckDB** when file-based analytics pays off.

---

## Suggested learning / build order

1. Install **PostgreSQL**, create a database, sketch tables for instruments and backtest runs (and candles if you load data there first).
2. Ingest a **small** historical dataset for one symbol and timeframe.
3. Implement a minimal **bar-close** backtest in code; verify PnL on paper.
4. Persist **run parameters + summary metrics** to Postgres.
5. Add **fees, slippage, position limits**, then multi-symbol if needed.
6. Introduce **Timescale** when time-series tables warrant it.
7. Introduce **Parquet** archive and optionally **DuckDB** when scale or research workflow justifies it.

---

## Quick glossary

| Term | One-line meaning |
|------|------------------|
| **PostgreSQL** | General-purpose relational database; source of truth for structured trading and backtest metadata. |
| **TimescaleDB** | Postgres extension optimized for time-stamped series (e.g. candles). |
| **Parquet** | Columnar file format for efficient storage and scanning of large histories. |
| **DuckDB** | Embedded analytical database; great for querying Parquet/CSV without a separate server. |
| **Redis** | In-memory data store; good for live streams in the current worker, not the main historical archive. |

---

## Revision note

This is a **reference** doc, not a deployment runbook. Adjust table names and services when the backtesting projects and migrations exist in the repository.
