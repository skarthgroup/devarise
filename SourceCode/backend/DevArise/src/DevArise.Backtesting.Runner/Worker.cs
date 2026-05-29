using DevArise.Backtesting.Engine;
using DevArise.Backtesting.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace DevArise.Backtesting.Runner;

public sealed class Worker(
    ILogger<Worker> logger,
    IConfiguration config,
    IOptions<BacktestingDataOptions> dataOptions,
    ZerodhaKiteHistoricalClient kiteHistorical,
    IHostApplicationLifetime lifetime) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        Guid? runId = null;
        BacktestRunWriter? runWriter = null;

        try
        {
            var apiKey = config["Zerodha:ApiKey"] ?? throw new InvalidOperationException("Missing Zerodha:ApiKey.");
            var accessToken = config["Zerodha:AccessToken"]
                ?? throw new InvalidOperationException("Missing Zerodha:AccessToken. Generate from Kite Connect login flow.");

            var cs =
                config.GetConnectionString("BacktestingPostgres")
                ?? throw new InvalidOperationException("Missing connection string: ConnectionStrings:BacktestingPostgres");

            BacktestingDatabaseMigrator.Migrate(cs, logger);

            var opts = dataOptions.Value;
            if (string.IsNullOrWhiteSpace(opts.InstrumentToken))
                throw new InvalidOperationException("Set BacktestingData:InstrumentToken to the Kite instrument_token (integer as string).");

            var from = DateTimeOffset.Parse(opts.FromUtc + "Z");
            var to = DateTimeOffset.Parse(opts.ToUtcExclusive + "Z");
            var kiteInterval = MapToKiteInterval(opts.Interval);

            var instrumentRepo = new InstrumentRepository(cs);
            var candleRepo = new CandleRepository(cs);
            runWriter = new BacktestRunWriter(cs);

            var instrumentId = await instrumentRepo.UpsertBySymbolAsync(opts.TradingSymbol, name: $"{opts.Exchange}:{opts.TradingSymbol}", stoppingToken);

            runId = await runWriter.BeginRunAsync(
                strategyName: "BuyHold",
                strategyVersion: "0.1.0",
                parameters: new
                {
                    exchange = opts.Exchange,
                    tradingSymbol = opts.TradingSymbol,
                    instrumentToken = opts.InstrumentToken,
                    interval = kiteInterval,
                    fromUtc = opts.FromUtc,
                    toUtcExclusive = opts.ToUtcExclusive,
                },
                stoppingToken);

            var bars = await kiteHistorical.GetBarsAsync(
                apiKey,
                accessToken,
                opts.InstrumentToken,
                kiteInterval,
                from,
                to,
                opts.HistoricalChunkDays,
                opts.InterRequestDelayMs,
                stoppingToken);

            var candleRows = bars
                .Select(b => new CandleRow(b.TimestampUtc, b.Open, b.High, b.Low, b.Close, b.Volume))
                .ToArray();

            await candleRepo.UpsertCandlesAsync(
                instrumentId,
                timeframe: kiteInterval,
                source: "kite",
                candles: candleRows,
                stoppingToken);

            var dbRows = await candleRepo.LoadCandlesAsync(instrumentId, kiteInterval, from, to, stoppingToken);
            var barsFromDb = dbRows
                .Select(r => new Bar(r.TimestampUtc, r.Open, r.High, r.Low, r.Close, r.Volume))
                .ToArray();

            var metrics = BuyHoldBacktest.Run(barsFromDb);
            await runWriter.UpsertMetricsAsync(runId.Value, metrics, stoppingToken);
            await runWriter.CompleteRunAsync(runId.Value, stoppingToken);

            logger.LogInformation("Backtest finished. RunId={RunId}, Bars={Bars}.", runId, barsFromDb.Length);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Backtest runner failed.");

            if (runId is not null && runWriter is not null)
                await runWriter.FailRunAsync(runId.Value, ex.ToString(), stoppingToken);

            throw;
        }
        finally
        {
            lifetime.StopApplication();
        }
    }

    private static string MapToKiteInterval(string interval)
    {
        var i = interval.Trim().ToLowerInvariant();
        return i switch
        {
            "1m" or "1min" or "min" or "minute" => "minute",
            "3m" => "3minute",
            "5m" => "5minute",
            "10m" => "10minute",
            "15m" => "15minute",
            "30m" => "30minute",
            "60m" or "1h" => "60minute",
            "1d" or "d" or "day" => "day",
            _ => interval
        };
    }
}
