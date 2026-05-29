using System.Text.Json;
using Devarise.Contracts.Events;
using Devarise.Contracts.Services;
using Devarise.Domain.MarketData;
using StackExchange.Redis;

namespace Devarise.Infrastructure.Redis;

/// <summary>
/// Publishes market data events to Redis Streams.
/// </summary>
public sealed class RedisEventPublisher : IEventPublisher
{
    private readonly IConnectionMultiplexer _redis;
    private readonly JsonSerializerOptions _jsonOptions;

    private static readonly JsonSerializerOptions DefaultJsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = false
    };

    public RedisEventPublisher(IConnectionMultiplexer redis, JsonSerializerOptions? jsonOptions = null)
    {
        _redis = redis;
        _jsonOptions = jsonOptions ?? DefaultJsonOptions;
    }

    public async Task PublishTickAsync(Tick tick, CancellationToken cancellationToken = default)
    {
        var db = _redis.GetDatabase();
        var payload = SerializeTick(tick);
        await db.StreamAddAsync(MarketDataEvents.TickStream, payload);
    }

    public async Task PublishCandleAsync(Candle candle, CancellationToken cancellationToken = default)
    {
        var db = _redis.GetDatabase();
        var streamKey = $"{MarketDataEvents.CandleStreamPrefix}{candle.TimeFrame.ToString().ToLowerInvariant()}";
        var payload = SerializeCandle(candle);
        await db.StreamAddAsync(streamKey, payload);
    }

    private NameValueEntry[] SerializeTick(Tick tick)
    {
        var json = JsonSerializer.Serialize(new
        {
            InstrumentId = new
            {
                tick.InstrumentId.Broker,
                tick.InstrumentId.Symbol,
                tick.InstrumentId.Exchange,
                tick.InstrumentId.BrokerToken
            },
            tick.Timestamp,
            tick.LastPrice,
            tick.Volume,
            tick.BidPrice,
            tick.AskPrice,
            tick.OpenInterest
        }, _jsonOptions);

        return [new NameValueEntry("data", json), new NameValueEntry("timestamp", tick.Timestamp.Ticks)];
    }

    private NameValueEntry[] SerializeCandle(Candle candle)
    {
        var json = JsonSerializer.Serialize(new
        {
            InstrumentId = new
            {
                candle.InstrumentId.Broker,
                candle.InstrumentId.Symbol,
                candle.InstrumentId.Exchange,
                candle.InstrumentId.BrokerToken
            },
            candle.TimeFrame,
            candle.OpenTime,
            candle.Open,
            candle.High,
            candle.Low,
            candle.Close,
            candle.Volume
        }, _jsonOptions);

        return [new NameValueEntry("data", json), new NameValueEntry("timestamp", candle.OpenTime.Ticks)];
    }
}
