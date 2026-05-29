using Devarise.Domain.MarketData;

namespace Devarise.Contracts.Services;

/// <summary>
/// Publishes market data events to Redis streams for downstream consumers.
/// </summary>
public interface IEventPublisher
{
    /// <summary>
    /// Publish a normalized tick to the tick stream.
    /// </summary>
    Task PublishTickAsync(Tick tick, CancellationToken cancellationToken = default);

    /// <summary>
    /// Publish a completed candle to the appropriate candle stream.
    /// </summary>
    Task PublishCandleAsync(Candle candle, CancellationToken cancellationToken = default);
}
