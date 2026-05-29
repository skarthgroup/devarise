# Devarise Trading Platform

.NET 10 trading platform implementing the [Development Plan](../docs/DEVARISE_TRADING_PLATFORM_DEVELOPMENT_PLAN.md).

## Quick Start

### Prerequisites

- .NET 10 SDK
- Redis (for event streaming)

### Run Market Data Worker

```bash
cd backend/Devarise
dotnet run --project src/Devarise.MarketDataWorker
```

Configure Zerodha/Dhan credentials via User Secrets or `appsettings.Development.json`:

```bash
dotnet user-secrets set "Zerodha:ApiKey" "your-api-key" --project src/Devarise.MarketDataWorker
dotnet user-secrets set "Zerodha:AccessToken" "your-access-token" --project src/Devarise.MarketDataWorker
```

## k3s / Kubernetes Deployment

### Build Image

```bash
cd backend/Devarise
docker build -t devarise-marketdataworker:latest .
```

### Deploy with Helm

```bash
helm install devarise ./helm/devarise \
  --set zerodha.apiKey=YOUR_KEY \
  --set zerodha.accessToken=YOUR_TOKEN \
  --set marketDataWorker.image.repository=devarise-marketdataworker \
  --set marketDataWorker.image.tag=latest
```

See [helm/README.md](helm/README.md) for full deployment options.

## Architecture

See [ARCHITECTURE.md](docs/ARCHITECTURE.md) for solution structure and data flow.

## Implemented Phases

- **Phase 1**: Devarise.MarketDataWorker - Tick normalization, candle generation (1m/5m/15m), Redis publishing, health endpoints, Docker + Helm
- **Phase 8** (partial): Broker adapters - Zerodha and Dhan interfaces (Zerodha stub; Dhan WebSocket stub)
