namespace Devarise.MarketData.Abstractions;

/// <summary>
/// Abstraction for broker/exchange market data feeds.
/// Implemented by Zerodha, Dhan, and crypto adapters.
/// </summary>
public interface IMarketDataFeed : IAsyncDisposable
{
    string BrokerId { get; }
    Task ConnectAsync(CancellationToken cancellationToken = default);
    Task SubscribeAsync(IReadOnlyList<string> instrumentTokens, CancellationToken cancellationToken = default);
    System.Threading.Channels.ChannelReader<RawTick> Ticks { get; }
}

/// <summary>
/// Raw tick from broker - before normalization to domain Tick.
/// </summary>
public readonly record struct RawTick(
    string BrokerId,
    string InstrumentToken,
    string Symbol,
    string Exchange,
    DateTime Timestamp,
    decimal LastPrice,
    long Volume,
    decimal? BidPrice,
    decimal? AskPrice,
    decimal? OpenInterest);
