namespace Devarise.Contracts.Services;

/// <summary>
/// Re-export for services that need market data feed. Adapters implement Devarise.MarketData.Abstractions.IMarketDataFeed.
/// </summary>
public interface IMarketDataFeed : Devarise.MarketData.Abstractions.IMarketDataFeed;
