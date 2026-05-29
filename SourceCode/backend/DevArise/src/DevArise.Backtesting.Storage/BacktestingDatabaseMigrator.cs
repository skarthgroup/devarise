using System.Reflection;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace DevArise.Backtesting.Storage;

public static class BacktestingDatabaseMigrator
{
    public static void Migrate(string connectionString, ILogger logger)
    {
        ApplyEmbeddedSqlMigrations(connectionString, logger).GetAwaiter().GetResult();
    }

    private static async Task ApplyEmbeddedSqlMigrations(string connectionString, ILogger logger)
    {
        var asm = Assembly.GetExecutingAssembly();
        var migrationResources = asm
            .GetManifestResourceNames()
            .Where(n => n.Contains(".Migrations.", StringComparison.OrdinalIgnoreCase) && n.EndsWith(".sql", StringComparison.OrdinalIgnoreCase))
            .OrderBy(n => n, StringComparer.OrdinalIgnoreCase)
            .ToArray();

        if (migrationResources.Length == 0)
            throw new InvalidOperationException("No embedded SQL migrations found. Expected resources under Migrations/*.sql.");

        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync();

        await using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = """
CREATE TABLE IF NOT EXISTS __schema_migrations (
    script_name TEXT PRIMARY KEY,
    applied_utc TIMESTAMPTZ NOT NULL DEFAULT now()
);
""";
            await cmd.ExecuteNonQueryAsync();
        }

        foreach (var resourceName in migrationResources)
        {
            var scriptName = resourceName.Split('.').TakeLast(2).Aggregate((a, b) => $"{a}.{b}");

            var alreadyApplied = await IsAppliedAsync(conn, resourceName);
            if (alreadyApplied)
                continue;

            logger.LogInformation("Applying migration {Migration}.", scriptName);

            var sql = await ReadEmbeddedTextAsync(asm, resourceName);
            await using var tx = await conn.BeginTransactionAsync();

            await using (var cmd = conn.CreateCommand())
            {
                cmd.Transaction = tx;
                cmd.CommandText = sql;
                await cmd.ExecuteNonQueryAsync();
            }

            await using (var cmd = conn.CreateCommand())
            {
                cmd.Transaction = tx;
                cmd.CommandText = "INSERT INTO __schema_migrations(script_name) VALUES (@name);";
                cmd.Parameters.AddWithValue("name", resourceName);
                await cmd.ExecuteNonQueryAsync();
            }

            await tx.CommitAsync();
        }

        logger.LogInformation("Backtesting DB migrations applied successfully.");
    }

    private static async Task<bool> IsAppliedAsync(NpgsqlConnection conn, string resourceName)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT 1 FROM __schema_migrations WHERE script_name = @name LIMIT 1;";
        cmd.Parameters.AddWithValue("name", resourceName);
        var result = await cmd.ExecuteScalarAsync();
        return result is not null;
    }

    private static async Task<string> ReadEmbeddedTextAsync(Assembly asm, string resourceName)
    {
        await using var stream = asm.GetManifestResourceStream(resourceName)
            ?? throw new InvalidOperationException($"Embedded resource not found: {resourceName}");
        using var reader = new StreamReader(stream);
        return await reader.ReadToEndAsync();
    }
}

