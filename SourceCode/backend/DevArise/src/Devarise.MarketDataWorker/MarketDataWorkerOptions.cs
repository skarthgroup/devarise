namespace Devarise.MarketDataWorker;

/// <summary>
/// Configuration for the Market Data Worker.
/// </summary>
public sealed class MarketDataWorkerOptions
{
    public const string SectionName = "MarketDataWorker";

    /// <summary>
    /// Publish normalized ticks to Redis.
    /// </summary>
    public bool PublishTicks { get; set; } = true;

    /// <summary>
    /// Publish generated candles to Redis.
    /// </summary>
    public bool PublishCandles { get; set; } = true;

    /// <summary>
    /// Zerodha instrument tokens to subscribe (e.g., 256265 for NIFTY 50).
    /// </summary>
    public List<string> ZerodhaInstrumentTokens { get; set; } = [];

    /// <summary>
    /// Dhan instrument tokens to subscribe.
    /// </summary>
    public List<string> DhanInstrumentTokens { get; set; } = [];
}
