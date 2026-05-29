using System.Threading.Channels;
using Devarise.Contracts.Services;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Devarise.MarketDataWorker;

/// <summary>
/// Orchestrates market data collection: connects to feeds, normalizes ticks,
/// generates candles, and publishes to Redis.
/// </summary>
public sealed class MarketDataWorkerService : BackgroundService
{
    private readonly ILogger<MarketDataWorkerService> _logger;
    private readonly IEnumerable<Devarise.MarketData.Abstractions.IMarketDataFeed> _feeds;
    private readonly ITickNormalizer _tickNormalizer;
    private readonly ICandleGenerator _candleGenerator;
    private readonly IEventPublisher _eventPublisher;
    private readonly MarketDataWorkerOptions _options;

    public MarketDataWorkerService(
        ILogger<MarketDataWorkerService> logger,
        IEnumerable<Devarise.MarketData.Abstractions.IMarketDataFeed> feeds,
        ITickNormalizer tickNormalizer,
        ICandleGenerator candleGenerator,
        IEventPublisher eventPublisher,
        IOptions<MarketDataWorkerOptions> options)
    {
        _logger = logger;
        _feeds = feeds;
        _tickNormalizer = tickNormalizer;
        _candleGenerator = candleGenerator;
        _eventPublisher = eventPublisher;
        _options = options.Value;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Market Data Worker starting. Feeds: {FeedCount}", _feeds.Count());

        var tasks = _feeds.Select(feed => RunFeedAsync(feed, stoppingToken)).ToList();
        await Task.WhenAll(tasks);
    }

    private async Task RunFeedAsync(Devarise.MarketData.Abstractions.IMarketDataFeed feed, CancellationToken stoppingToken)
    {
        try
        {
            await feed.ConnectAsync(stoppingToken);

            var instrumentTokens = GetInstrumentTokensForBroker(feed.BrokerId);
            if (instrumentTokens.Count > 0)
            {
                await feed.SubscribeAsync(instrumentTokens, stoppingToken);
                _logger.LogInformation("Subscribed to {Count} instruments on {Broker}", instrumentTokens.Count, feed.BrokerId);
            }

            await foreach (var rawTick in feed.Ticks.ReadAllAsync(stoppingToken))
            {
                try
                {
                    var tick = _tickNormalizer.Normalize(rawTick);

                    if (_options.PublishTicks)
                        await _eventPublisher.PublishTickAsync(tick, stoppingToken);

                    await foreach (var candle in _candleGenerator.ProcessTickAsync(tick, stoppingToken))
                    {
                        if (_options.PublishCandles)
                            await _eventPublisher.PublishCandleAsync(candle, stoppingToken);
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Error processing tick from {Broker}", feed.BrokerId);
                }
            }
        }
        catch (OperationCanceledException)
        {
            _logger.LogInformation("Feed {Broker} stopped", feed.BrokerId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Feed {Broker} failed", feed.BrokerId);
        }
        finally
        {
            await feed.DisposeAsync();
        }
    }

    private IReadOnlyList<string> GetInstrumentTokensForBroker(string brokerId)
    {
        return brokerId switch
        {
            "Zerodha" => _options.ZerodhaInstrumentTokens,
            "Dhan" => _options.DhanInstrumentTokens,
            _ => []
        };
    }
}
