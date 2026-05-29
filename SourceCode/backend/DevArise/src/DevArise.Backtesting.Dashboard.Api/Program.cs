using DevArise.Backtesting.Storage;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("BacktestingPostgres")
    ?? throw new InvalidOperationException("ConnectionStrings:BacktestingPostgres is required.");

builder.Services.AddSingleton(_ => new BacktestRunReader(connectionString));

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173", "http://127.0.0.1:5173"];

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var app = builder.Build();

app.UseCors();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.MapGet("/api/runs", async (BacktestRunReader reader, int? take, CancellationToken ct) =>
{
    var list = await reader.ListRecentAsync(take ?? 50, ct);
    return Results.Ok(list);
});

app.MapGet("/api/runs/{id:guid}", async (Guid id, BacktestRunReader reader, CancellationToken ct) =>
{
    var detail = await reader.GetAsync(id, ct);
    return detail is null ? Results.NotFound() : Results.Ok(detail);
});

app.Run();
