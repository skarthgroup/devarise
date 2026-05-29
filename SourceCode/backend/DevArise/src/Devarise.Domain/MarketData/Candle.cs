namespace Devarise.Domain.MarketData;

/// <summary>
/// OHLC candle - aggregated from ticks for a given timeframe.
/// </summary>
/// <param name="InstrumentId">Instrument identifier.</param>
/// <param name="TimeFrame">Candle timeframe.</param>
/// <param name="OpenTime">Candle open timestamp (UTC).</param>
/// <param name="Open">Open price.</param>
/// <param name="High">High price.</param>
/// <param name="Low">Low price.</param>
/// <param name="Close">Close price.</param>
/// <param name="Volume">Total volume.</param>
public readonly record struct Candle(
    InstrumentId InstrumentId,
    CandleTimeFrame TimeFrame,
    DateTime OpenTime,
    decimal Open,
    decimal High,
    decimal Low,
    decimal Close,
    long Volume);
