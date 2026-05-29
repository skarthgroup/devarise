using Devarise.Adapters.Dhan;
using Devarise.Adapters.Zerodha;
using Devarise.Contracts.Services;
using Devarise.Infrastructure.Redis;
using Devarise.MarketDataWorker;
using Devarise.MarketDataWorker.Services;
using HealthChecks.UI.Client;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.Extensions.Logging;
using StackExchange.Redis;

var builder = WebApplication.CreateBuilder(args);

// Configuration
builder.Services.Configure<MarketDataWorkerOptions>(
    builder.Configuration.GetSection(MarketDataWorkerOptions.SectionName));

// Redis
var redisConnection = builder.Configuration.GetConnectionString("Redis") ?? "localhost:6379";
builder.Services.AddSingleton<IConnectionMultiplexer>(sp =>
{
    var config = ConfigurationOptions.Parse(redisConnection);
    return ConnectionMultiplexer.Connect(config);
});

// Health checks
builder.Services.AddHealthChecks()
    .AddRedis(redisConnection, name: "redis");

// Services
builder.Services.AddSingleton<ITickNormalizer, TickNormalizer>();
builder.Services.AddSingleton<ICandleGenerator, CandleGenerator>();
builder.Services.AddSingleton<IEventPublisher>(sp =>
{
    var redis = sp.GetRequiredService<IConnectionMultiplexer>();
    return new RedisEventPublisher(redis);
});

// Market data feeds - register based on configuration
builder.Services.AddSingleton<IEnumerable<Devarise.MarketData.Abstractions.IMarketDataFeed>>(sp =>
{
    var config = sp.GetRequiredService<IConfiguration>();
    var feeds = new List<Devarise.MarketData.Abstractions.IMarketDataFeed>();

    var zerodhaApiKey = config["Zerodha:ApiKey"];
    var zerodhaAccessToken = config["Zerodha:AccessToken"];
    if (!string.IsNullOrEmpty(zerodhaApiKey) && !string.IsNullOrEmpty(zerodhaAccessToken))
    {
        var zLogger = sp.GetService<ILogger<ZerodhaMarketDataFeed>>();
        feeds.Add(new ZerodhaMarketDataFeed(zerodhaApiKey, zerodhaAccessToken, zLogger));
    }

    var dhanAccessToken = config["Dhan:AccessToken"];
    if (!string.IsNullOrEmpty(dhanAccessToken))
    {
        feeds.Add(new DhanMarketDataFeed(dhanAccessToken));
    }

    return feeds;
});

builder.Services.AddHostedService<MarketDataWorkerService>();

var app = builder.Build();

// Health endpoints for k8s liveness/readiness probes
app.MapGet("/health/live", () => Results.Ok(new { status = "healthy" }));
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    ResponseWriter = UIResponseWriter.WriteHealthCheckUIResponse
});

app.Run();
