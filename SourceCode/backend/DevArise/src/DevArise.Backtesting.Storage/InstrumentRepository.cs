using Npgsql;

namespace DevArise.Backtesting.Storage;

public sealed class InstrumentRepository(string connectionString)
{
    public async Task<Guid> UpsertBySymbolAsync(string symbol, string? name, CancellationToken ct)
    {
        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
WITH upsert AS (
    INSERT INTO instruments (instrument_id, symbol, exchange, name)
    VALUES (@id, @symbol, NULL, @name)
    ON CONFLICT (symbol) DO UPDATE
    SET name = COALESCE(EXCLUDED.name, instruments.name)
    RETURNING instrument_id
)
SELECT instrument_id FROM upsert;
""";
        cmd.Parameters.AddWithValue("id", Guid.NewGuid());
        cmd.Parameters.AddWithValue("symbol", symbol);
        cmd.Parameters.AddWithValue("name", (object?)name ?? DBNull.Value);

        var result = await cmd.ExecuteScalarAsync(ct);
        return result is Guid id
            ? id
            : Guid.Parse(Convert.ToString(result) ?? throw new InvalidOperationException("Unexpected instrument_id return type."));
    }
}
