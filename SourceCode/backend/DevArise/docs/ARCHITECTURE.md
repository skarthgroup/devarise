# Devarise Trading Platform - Architecture

## Solution Structure (Clean Architecture)

```
backend/Devarise/
├── Devarise.sln
├── src/
│   ├── Devarise.Domain/              # Core domain models (no dependencies)
│   ├── Devarise.MarketData.Abstractions/  # Feed interfaces, RawTick (adapter boundary)
│   ├── Devarise.Contracts/           # Service interfaces, events (references Domain)
│   ├── Devarise.Infrastructure.Redis/    # Redis Streams event publishing
│   ├── Devarise.Adapters.Zerodha/    # Zerodha Kite WebSocket adapter
│   ├── Devarise.Adapters.Dhan/       # Dhan WebSocket adapter (stub)
│   └── Devarise.MarketDataWorker/    # Phase 1 - Market data collection worker
```

## Layer Dependencies

- **Domain** ← Contracts ← MarketDataWorker
- **MarketData.Abstractions** ← Adapters (Zerodha, Dhan)
- **Contracts** ← Infrastructure.Redis, MarketDataWorker

## Phase 1: Market Data Worker Flow

1. **Feeds** (Zerodha, Dhan) connect via WebSocket and push `RawTick` to a Channel
2. **TickNormalizer** converts `RawTick` → domain `Tick`
3. **CandleGenerator** aggregates ticks into 1m/5m/15m OHLC candles
4. **RedisEventPublisher** publishes ticks and candles to Redis Streams

## Redis Streams

- `devarise:marketdata:ticks` - Normalized tick stream
- `devarise:marketdata:candles:oneminute` - 1m candles
- `devarise:marketdata:candles:fiveminutes` - 5m candles
- `devarise:marketdata:candles:fifteenminutes` - 15m candles

## Configuration

- **Zerodha**: `Zerodha:ApiKey`, `Zerodha:AccessToken` (User Secrets)
- **Dhan**: `Dhan:AccessToken` (User Secrets)
- **Redis**: `ConnectionStrings:Redis` (default: localhost:6379)
- **Instruments**: `MarketDataWorker:ZerodhaInstrumentTokens`, `MarketDataWorker:DhanInstrumentTokens`

## Related documentation

- [Backtesting data stack (Postgres, Timescale, Parquet, DuckDB — phased)](./BACKTESTING_DATA_STACK.md)
