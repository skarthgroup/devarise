# Devarise Trading Platform - Development Plan

| Phase | Project Name | Technology | Project Type | Runs On | Delivery Timeline |
|-------|--------------|------------|--------------|---------|-------------------|
| 1 | Devarise.MarketDataWorker | .NET 10, WebSockets | Worker Service | Oracle VM | 1-2 weeks |
| 2 | Devarise.DataStore | PostgreSQL + TimescaleDB | Database | Oracle VM | 3-5 days |
| 3 | Devarise.IndicatorEngine | .NET 10, Skender.Stock.Indicators | Worker Service | Oracle VM | 1 week |
| 4 | Devarise.StrategyEngine | .NET 10 | Worker Service | Oracle VM | 1-2 weeks |
| 5 | Devarise.SignalService | .NET 10, Redis Streams | Worker Service | Oracle VM | 4-6 days |
| 6 | Devarise.RiskEngine | .NET 10 | Worker Service | Oracle VM | 4-6 days |
| 7 | Devarise.ExecutionEngine | .NET 10, REST APIs | Worker Service | Oracle VM | 1 week |
| 8 | Devarise.BrokerAdapters | .NET 10 | Class Library | Oracle VM | 1 week |
| 9 | Devarise.StrategyManagerApi | ASP.NET Core | Web API | Oracle VM | 1 week |
| 10 | Devarise.TradingDashboard | Svelte + ASP.NET API | Web Application | Oracle VM | 2 weeks |
| 11 | Devarise.AlertWorker | .NET 10 | Worker Service | Oracle VM | 3-4 days |
| 12 | Devarise.BacktestingLab | Python, pandas, vectorbt, TA-Lib | Research Project | Local i9 Machine | 2 weeks |
| 13 | Devarise.StrategyDiscovery | Python, NumPy, ML libraries | Research Project | Local i9 Machine | 2-3 weeks |
| 14 | Devarise.MarketScanner | Python (optional Rust later) | Console / Service | Local i9 Machine | 1-2 weeks |

---

## Phase 1: Devarise.MarketDataWorker

**Technology:** .NET 10, WebSockets  
**Project Type:** Worker Service  
**Runs On:** Oracle VM  
**Delivery Timeline:** 1-2 weeks

Connects to broker and exchange APIs, continuously collects real-time market data, and standardizes incoming data for the platform.

**Key Features:**
- Zerodha WebSocket integration
- Dhan WebSocket integration
- Crypto exchange feed support
- Tick normalization
- Candle generation (1m/5m/15m)
- Publish events to Redis

---

## Phase 2: Devarise.DataStore

**Technology:** PostgreSQL + TimescaleDB  
**Project Type:** Database  
**Runs On:** Oracle VM  
**Delivery Timeline:** 3-5 days

Central storage for all platform data, optimized for time-series queries and high-speed reads for backtesting and live trading.

**Key Features:**
- Store candle data
- Store tick data
- Instrument metadata
- Trade history
- Signals
- Orders
- Indexed queries for fast retrieval

---

## Phase 3: Devarise.IndicatorEngine

**Technology:** .NET 10, Skender.Stock.Indicators  
**Project Type:** Worker Service  
**Runs On:** Oracle VM  
**Delivery Timeline:** 1 week

Processes incoming market data and calculates technical indicators used by strategies, ensuring indicators are calculated once and reused.

**Key Features:**
- RSI, EMA, SMA, MACD, VWAP, ATR, Bollinger Bands
- Multi-timeframe indicators
- Indicator caching

---

## Phase 4: Devarise.StrategyEngine

**Technology:** .NET 10  
**Project Type:** Worker Service  
**Runs On:** Oracle VM  
**Delivery Timeline:** 1-2 weeks

Executes trading strategies using live market data and indicators, supporting multiple strategies simultaneously.

**Key Features:**
- Plugin-based strategy architecture
- Rule evaluation engine
- Multi-strategy support
- Parameter configuration

---

## Phase 5: Devarise.SignalService

**Technology:** .NET 10, Redis Streams  
**Project Type:** Worker Service  
**Runs On:** Oracle VM  
**Delivery Timeline:** 4-6 days

Converts strategy outputs into structured trading signals, handles signal filtering and publishing to downstream services.

**Key Features:**
- Signal generation
- Event publishing
- Signal validation
- Signal logging

---

## Phase 6: Devarise.RiskEngine

**Technology:** .NET 10  
**Project Type:** Worker Service  
**Runs On:** Oracle VM  
**Delivery Timeline:** 4-6 days

Applies capital protection rules before executing trades, ensuring no trade violates risk constraints.

**Key Features:**
- Max risk per trade
- Max daily loss limit
- Position sizing
- Exposure limits
- Trade rejection logic

---

## Phase 7: Devarise.ExecutionEngine

**Technology:** .NET 10, REST APIs  
**Project Type:** Worker Service  
**Runs On:** Oracle VM  
**Delivery Timeline:** 1 week

Responsible for sending trade orders to brokers and managing order lifecycle, ensuring reliable execution and tracking.

**Key Features:**
- Place orders
- Cancel orders
- Monitor order status
- Retry failed orders
- Execution logs

---

## Phase 8: Devarise.BrokerAdapters

**Technology:** .NET 10  
**Project Type:** Class Library  
**Runs On:** Oracle VM  
**Delivery Timeline:** 1 week

Provides a unified interface to interact with different broker APIs, with each broker implemented as an adapter.

**Key Features:**
- Zerodha adapter
- Dhan adapter
- Binance adapter
- Authentication management
- Unified order interface

---

## Phase 9: Devarise.StrategyManagerApi

**Technology:** ASP.NET Core  
**Project Type:** Web API  
**Runs On:** Oracle VM  
**Delivery Timeline:** 1 week

Administrative API that manages strategies and system configuration, used by the dashboard.

**Key Features:**
- Enable/disable strategies
- Capital allocation per strategy
- Configuration updates
- Strategy metrics

---

## Phase 10: Devarise.TradingDashboard

**Technology:** Svelte + ASP.NET API  
**Project Type:** Web Application  
**Runs On:** Oracle VM  
**Delivery Timeline:** 2 weeks

Real-time monitoring interface for trades, strategy performance, and system status.

**Key Features:**
- Live PnL dashboard
- Open positions view
- Strategy performance graphs
- Order history
- Account balances

---

## Phase 11: Devarise.AlertWorker

**Technology:** .NET 10  
**Project Type:** Worker Service  
**Runs On:** Oracle VM  
**Delivery Timeline:** 3-4 days

Sends notifications for important trading events or system issues.

**Key Features:**
- Trade alerts
- Risk alerts
- System failure alerts
- Telegram/email notifications

---

## Phase 12: Devarise.BacktestingLab

**Technology:** Python, pandas, vectorbt, TA-Lib  
**Project Type:** Research Project  
**Runs On:** Local i9 Machine  
**Delivery Timeline:** 2 weeks

Strategy development environment used for testing strategies on historical data before deploying them live.

**Key Features:**
- Historical data analysis
- Strategy backtesting
- Parameter optimization
- Performance metrics

---

## Phase 13: Devarise.StrategyDiscovery

**Technology:** Python, NumPy, ML libraries  
**Project Type:** Research Project  
**Runs On:** Local i9 Machine  
**Delivery Timeline:** 2-3 weeks

Advanced module that generates and tests large numbers of strategy combinations automatically.

**Key Features:**
- Automated strategy generation
- Parameter search
- Monte Carlo simulations
- Performance ranking

---

## Phase 14: Devarise.MarketScanner

**Technology:** Python (optional Rust later)  
**Project Type:** Console / Service  
**Runs On:** Local i9 Machine  
**Delivery Timeline:** 1-2 weeks

Scans thousands of instruments for trading opportunities such as breakouts or unusual volume spikes.

**Key Features:**
- Breakout detection
- Volatility scanning
- Arbitrage detection
- Asset ranking
