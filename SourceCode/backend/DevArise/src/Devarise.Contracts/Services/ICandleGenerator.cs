using Devarise.Domain.MarketData;

namespace Devarise.Contracts.Services;

/// <summary>
/// Aggregates ticks into OHLC candles for configured timeframes.
/// </summary>
public interface ICandleGenerator
{
    /// <summary>
    /// Supported timeframes for candle generation.
    /// </summary>
    IReadOnlyList<CandleTimeFrame> SupportedTimeFrames { get; }

    /// <summary>
    /// Process a tick and emit any completed candles.
    /// </summary>
    IAsyncEnumerable<Candle> ProcessTickAsync(Tick tick, CancellationToken cancellationToken = default);
}
