namespace DevArise.Backtesting.Runner;

public sealed class BacktestingDataOptions
{
    public const string SectionName = "BacktestingData";

    /// <summary>Kite trading symbol without exchange prefix, e.g. PGEL, INFY.</summary>
    public string TradingSymbol { get; set; } = "PGEL";

    /// <summary>Exchange id for display / storage, e.g. NSE.</summary>
    public string Exchange { get; set; } = "NSE";

    /// <summary>Kite instrument_token (numeric string from instruments dump).</summary>
    public string InstrumentToken { get; set; } = "";

    /// <summary>Kite interval: minute, 3minute, 5minute, day, etc.</summary>
    public string Interval { get; set; } = "minute";

    /// <summary>Inclusive UTC date (yyyy-MM-dd).</summary>
    public string FromUtc { get; set; } = "2024-01-01";

    /// <summary>Exclusive UTC date (yyyy-MM-dd).</summary>
    public string ToUtcExclusive { get; set; } = "2025-01-01";

    /// <summary>Chunk size in days for historical pulls (minute data must be chunked).</summary>
    public int HistoricalChunkDays { get; set; } = 60;

    /// <summary>Delay between Kite REST chunk calls (ms).</summary>
    public int InterRequestDelayMs { get; set; } = 350;
}
