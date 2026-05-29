using System.Text.Json;
using Npgsql;

namespace DevArise.Backtesting.Storage;

public sealed class BacktestRunWriter(string connectionString)
{
    public async Task<Guid> CreateCompletedRunAsync(
        string strategyName,
        string strategyVersion,
        object parameters,
        IReadOnlyDictionary<string, double> metrics,
        CancellationToken ct)
    {
        var runId = await BeginRunAsync(strategyName, strategyVersion, parameters, ct);
        await UpsertMetricsAsync(runId, metrics, ct);
        await CompleteRunAsync(runId, ct);
        return runId;
    }

    public async Task<Guid> BeginRunAsync(
        string strategyName,
        string strategyVersion,
        object parameters,
        CancellationToken ct)
    {
        var runId = Guid.NewGuid();
        var startedUtc = DateTimeOffset.UtcNow;

        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync(ct);

        var parametersJson = JsonSerializer.Serialize(parameters);

        await using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = """
INSERT INTO backtest_runs
    (backtest_run_id, strategy_name, strategy_version, started_utc, finished_utc, parameters_json, status, error)
VALUES
    (@id, @name, @version, @started, NULL, @params, @status, NULL);
""";
            cmd.Parameters.AddWithValue("id", runId);
            cmd.Parameters.AddWithValue("name", strategyName);
            cmd.Parameters.AddWithValue("version", strategyVersion);
            cmd.Parameters.AddWithValue("started", startedUtc.UtcDateTime);
            cmd.Parameters.AddWithValue("params", parametersJson);
            cmd.Parameters.AddWithValue("status", "running");

            await cmd.ExecuteNonQueryAsync(ct);
        }

        return runId;
    }

    public async Task UpsertMetricsAsync(Guid runId, IReadOnlyDictionary<string, double> metrics, CancellationToken ct)
    {
        if (metrics.Count == 0)
            return;

        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync(ct);

        await using var tx = await conn.BeginTransactionAsync(ct);

        foreach (var (key, value) in metrics)
        {
            await using var cmd = conn.CreateCommand();
            cmd.Transaction = tx;
            cmd.CommandText = """
INSERT INTO backtest_run_metrics
    (backtest_run_metric_id, backtest_run_id, metric_key, metric_value)
VALUES
    (@metric_id, @run_id, @key, @value)
ON CONFLICT (backtest_run_id, metric_key) DO UPDATE
SET metric_value = EXCLUDED.metric_value;
""";
            cmd.Parameters.AddWithValue("metric_id", Guid.NewGuid());
            cmd.Parameters.AddWithValue("run_id", runId);
            cmd.Parameters.AddWithValue("key", key);
            cmd.Parameters.AddWithValue("value", value);

            await cmd.ExecuteNonQueryAsync(ct);
        }

        await tx.CommitAsync(ct);
    }

    public async Task CompleteRunAsync(Guid runId, CancellationToken ct)
    {
        var finishedUtc = DateTimeOffset.UtcNow;

        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
UPDATE backtest_runs
SET finished_utc = @finished,
    status = 'completed',
    error = NULL
WHERE backtest_run_id = @id;
""";
        cmd.Parameters.AddWithValue("finished", finishedUtc.UtcDateTime);
        cmd.Parameters.AddWithValue("id", runId);

        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task FailRunAsync(Guid runId, string error, CancellationToken ct)
    {
        var finishedUtc = DateTimeOffset.UtcNow;

        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
UPDATE backtest_runs
SET finished_utc = @finished,
    status = 'failed',
    error = @error
WHERE backtest_run_id = @id;
""";
        cmd.Parameters.AddWithValue("finished", finishedUtc.UtcDateTime);
        cmd.Parameters.AddWithValue("error", error);
        cmd.Parameters.AddWithValue("id", runId);

        await cmd.ExecuteNonQueryAsync(ct);
    }
}

