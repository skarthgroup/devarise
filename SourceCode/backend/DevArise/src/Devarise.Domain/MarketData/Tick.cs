namespace Devarise.Domain.MarketData;

/// <summary>
/// Normalized tick data - standardized across all broker feeds.
/// </summary>
/// <param name="InstrumentId">Instrument identifier.</param>
/// <param name="Timestamp">Tick timestamp (UTC).</param>
/// <param name="LastPrice">Last traded price.</param>
/// <param name="Volume">Traded volume.</param>
/// <param name="BidPrice">Best bid price.</param>
/// <param name="AskPrice">Best ask price.</param>
/// <param name="OpenInterest">Open interest (for F&amp;O).</param>
public readonly record struct Tick(
    InstrumentId InstrumentId,
    DateTime Timestamp,
    decimal LastPrice,
    long Volume,
    decimal? BidPrice,
    decimal? AskPrice,
    decimal? OpenInterest);
