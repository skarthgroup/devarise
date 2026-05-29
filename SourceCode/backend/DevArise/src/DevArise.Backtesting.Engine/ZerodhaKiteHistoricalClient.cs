using KiteConnect;
using Microsoft.Extensions.Logging;

namespace DevArise.Backtesting.Engine;

/// <summary>
/// Fetches OHLC candles via official Kite Connect REST (<see cref="Kite.GetHistoricalData"/>).
/// </summary>
public sealed class ZerodhaKiteHistoricalClient(ILogger<ZerodhaKiteHistoricalClient> logger)
{
    /// <summary>
    /// Downloads candles for <paramref name="instrumentToken"/> between dates (UTC calendar dates).
    /// Large minute ranges are split into chunks because Kite enforces practical limits per call.
    /// </summary>
    public async Task<IReadOnlyList<Bar>> GetBarsAsync(
        string apiKey,
        string accessToken,
        string instrumentToken,
        string kiteInterval,
        DateTimeOffset fromInclusiveUtc,
        DateTimeOffset toExclusiveUtc,
        int chunkDays,
        int interRequestDelayMs,
        CancellationToken ct)
    {
        if (toExclusiveUtc <= fromInclusiveUtc)
            return Array.Empty<Bar>();

        chunkDays = Math.Clamp(chunkDays, 1, 365);
        interRequestDelayMs = Math.Clamp(interRequestDelayMs, 0, 60_000);

        var kite = new Kite(
            APIKey: apiKey,
            AccessToken: accessToken,
            Root: "https://api.kite.trade",
            Debug: false,
            Timeout: 120_000,
            Proxy: null,
            Pool: 1);

        kite.SetAccessToken(accessToken);

        var merged = new Dictionary<long, Bar>();

        var cursor = fromInclusiveUtc;
        var chunkIndex = 0;
        while (cursor < toExclusiveUtc)
        {
            ct.ThrowIfCancellationRequested();
            chunkIndex++;

            var chunkEnd = cursor.AddDays(chunkDays);
            if (chunkEnd > toExclusiveUtc)
                chunkEnd = toExclusiveUtc;

            logger.LogInformation(
                "Kite historical chunk {Chunk}: token {Token} interval {Interval} {From} -> {To} (exclusive)",
                chunkIndex,
                instrumentToken,
                kiteInterval,
                cursor,
                chunkEnd);

            // Kite expects DateTime range; keep UTC kind for consistency.
            var fromDt = DateTime.SpecifyKind(cursor.UtcDateTime, DateTimeKind.Utc);
            var toDt = DateTime.SpecifyKind(chunkEnd.UtcDateTime, DateTimeKind.Utc);

            var chunk = await Task.Run(
                () => kite.GetHistoricalData(
                    InstrumentToken: instrumentToken,
                    FromDate: fromDt,
                    ToDate: toDt,
                    Interval: kiteInterval,
                    Continuous: false,
                    OI: false),
                ct);

            foreach (var h in chunk)
            {
                var ts = DateTime.SpecifyKind(h.TimeStamp, DateTimeKind.Utc);
                var tsOffset = new DateTimeOffset(ts);
                merged[tsOffset.ToUnixTimeSeconds()] = new Bar(
                    tsOffset,
                    (double)h.Open,
                    (double)h.High,
                    (double)h.Low,
                    (double)h.Close,
                    h.Volume);
            }

            cursor = chunkEnd;

            if (interRequestDelayMs > 0 && cursor < toExclusiveUtc)
                await Task.Delay(interRequestDelayMs, ct);
        }

        var ordered = merged.Values.OrderBy(b => b.TimestampUtc).ToArray();
        logger.LogInformation("Downloaded {Count} Kite candles for token {Token}.", ordered.Length, instrumentToken);
        return ordered;
    }
}
