using Devarise.Domain.MarketData;

namespace Devarise.Contracts.Events;

/// <summary>
/// Redis stream keys and event names for market data.
/// </summary>
public static class MarketDataEvents
{
    public const string TickStream = "devarise:marketdata:ticks";
    public const string CandleStream = "devarise:marketdata:candles";
    public const string CandleStreamPrefix = "devarise:marketdata:candles:";
}
