using Npgsql;

namespace DevArise.Backtesting.Storage;

public sealed class BacktestRunReader(string connectionString)
{
    public async Task<IReadOnlyList<BacktestRunSummary>> ListRecentAsync(int take, CancellationToken ct = default)
    {
        take = Math.Clamp(take, 1, 500);

        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
SELECT backtest_run_id, strategy_name, strategy_version, started_utc, finished_utc, status, parameters_json
FROM backtest_runs
ORDER BY started_utc DESC
LIMIT @take;
""";
        cmd.Parameters.AddWithValue("take", take);

        var list = new List<BacktestRunSummary>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            list.Add(new BacktestRunSummary(
                Id: reader.GetGuid(0),
                StrategyName: reader.GetString(1),
                StrategyVersion: reader.GetString(2),
                StartedUtc: new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(3), DateTimeKind.Utc)),
                FinishedUtc: reader.IsDBNull(4) ? null : new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(4), DateTimeKind.Utc)),
                Status: reader.GetString(5),
                ParametersJson: reader.GetString(6)));
        }

        return list;
    }

    public async Task<BacktestRunDetail?> GetAsync(Guid runId, CancellationToken ct = default)
    {
        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync(ct);

        await using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = """
SELECT backtest_run_id, strategy_name, strategy_version, started_utc, finished_utc, parameters_json, status, error
FROM backtest_runs
WHERE backtest_run_id = @id;
""";
            cmd.Parameters.AddWithValue("id", runId);

            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct))
                return null;

            var summary = new BacktestRunSummary(
                Id: reader.GetGuid(0),
                StrategyName: reader.GetString(1),
                StrategyVersion: reader.GetString(2),
                StartedUtc: new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(3), DateTimeKind.Utc)),
                FinishedUtc: reader.IsDBNull(4) ? null : new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(4), DateTimeKind.Utc)),
                Status: reader.GetString(6),
                ParametersJson: reader.GetString(5));

            var error = reader.IsDBNull(7) ? null : reader.GetString(7);
            await reader.CloseAsync();

            var metrics = await LoadMetricsAsync(conn, runId, ct);
            return new BacktestRunDetail(summary, error, metrics);
        }
    }

    private static async Task<IReadOnlyList<BacktestRunMetricRow>> LoadMetricsAsync(
        NpgsqlConnection conn,
        Guid runId,
        CancellationToken ct)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
SELECT metric_key, metric_value
FROM backtest_run_metrics
WHERE backtest_run_id = @id
ORDER BY metric_key ASC;
""";
        cmd.Parameters.AddWithValue("id", runId);

        var rows = new List<BacktestRunMetricRow>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
            rows.Add(new BacktestRunMetricRow(reader.GetString(0), reader.GetDouble(1)));

        return rows;
    }
}

public sealed record BacktestRunSummary(
    Guid Id,
    string StrategyName,
    string StrategyVersion,
    DateTimeOffset StartedUtc,
    DateTimeOffset? FinishedUtc,
    string Status,
    string ParametersJson);

public sealed record BacktestRunMetricRow(string Key, double Value);

public sealed record BacktestRunDetail(BacktestRunSummary Run, string? Error, IReadOnlyList<BacktestRunMetricRow> Metrics);
