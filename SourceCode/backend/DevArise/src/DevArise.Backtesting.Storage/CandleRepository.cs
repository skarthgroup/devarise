using Npgsql;

namespace DevArise.Backtesting.Storage;

public sealed class CandleRepository(string connectionString)
{
    public async Task UpsertCandlesAsync(
        Guid instrumentId,
        string timeframe,
        string source,
        IReadOnlyList<CandleRow> candles,
        CancellationToken ct,
        int batchSize = 1000)
    {
        if (candles.Count == 0)
            return;

        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync(ct);

        for (var offset = 0; offset < candles.Count; offset += batchSize)
        {
            var batch = candles.Skip(offset).Take(batchSize).ToArray();
            await using var tx = await conn.BeginTransactionAsync(ct);

            foreach (var c in batch)
            {
                await using var cmd = conn.CreateCommand();
                cmd.Transaction = tx;
                cmd.CommandText = """
INSERT INTO candles
    (candle_id, instrument_id, timeframe, ts_utc, open, high, low, close, volume, source)
VALUES
    (@id, @instrument_id, @timeframe, @ts, @open, @high, @low, @close, @volume, @source)
ON CONFLICT (instrument_id, timeframe, ts_utc) DO UPDATE
SET
    open = EXCLUDED.open,
    high = EXCLUDED.high,
    low = EXCLUDED.low,
    close = EXCLUDED.close,
    volume = EXCLUDED.volume,
    source = EXCLUDED.source;
""";
                cmd.Parameters.AddWithValue("id", Guid.NewGuid());
                cmd.Parameters.AddWithValue("instrument_id", instrumentId);
                cmd.Parameters.AddWithValue("timeframe", timeframe);
                cmd.Parameters.AddWithValue("ts", c.TimestampUtc.UtcDateTime);
                cmd.Parameters.AddWithValue("open", c.Open);
                cmd.Parameters.AddWithValue("high", c.High);
                cmd.Parameters.AddWithValue("low", c.Low);
                cmd.Parameters.AddWithValue("close", c.Close);
                cmd.Parameters.AddWithValue("volume", c.Volume);
                cmd.Parameters.AddWithValue("source", source);

                await cmd.ExecuteNonQueryAsync(ct);
            }

            await tx.CommitAsync(ct);
        }
    }

    public async Task<IReadOnlyList<CandleRow>> LoadCandlesAsync(
        Guid instrumentId,
        string timeframe,
        DateTimeOffset fromInclusive,
        DateTimeOffset toExclusive,
        CancellationToken ct)
    {
        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
SELECT ts_utc, open, high, low, close, volume
FROM candles
WHERE instrument_id = @instrument_id
  AND timeframe = @timeframe
  AND ts_utc >= @from
  AND ts_utc < @to
ORDER BY ts_utc ASC;
""";
        cmd.Parameters.AddWithValue("instrument_id", instrumentId);
        cmd.Parameters.AddWithValue("timeframe", timeframe);
        cmd.Parameters.AddWithValue("from", fromInclusive.UtcDateTime);
        cmd.Parameters.AddWithValue("to", toExclusive.UtcDateTime);

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var rows = new List<CandleRow>();
        while (await reader.ReadAsync(ct))
        {
            rows.Add(new CandleRow(
                TimestampUtc: new DateTimeOffset(reader.GetDateTime(0), TimeSpan.Zero),
                Open: reader.GetDouble(1),
                High: reader.GetDouble(2),
                Low: reader.GetDouble(3),
                Close: reader.GetDouble(4),
                Volume: reader.GetDouble(5)));
        }

        return rows;
    }
}

public readonly record struct CandleRow(
    DateTimeOffset TimestampUtc,
    double Open,
    double High,
    double Low,
    double Close,
    double Volume);
