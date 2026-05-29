using System.Threading.Channels;
using Devarise.MarketData.Abstractions;
using KiteConnect;
using Microsoft.Extensions.Logging;

namespace Devarise.Adapters.Zerodha;

/// <summary>
/// Zerodha Kite Connect WebSocket market data feed (<see cref="Ticker"/>).
/// </summary>
public sealed class ZerodhaMarketDataFeed : IMarketDataFeed
{
    private readonly string _apiKey;
    private readonly string _accessToken;
    private readonly ILogger<ZerodhaMarketDataFeed>? _logger;
    private readonly Channel<RawTick> _tickChannel;
    private Ticker? _ticker;
    private bool _disposed;

    public ZerodhaMarketDataFeed(string apiKey, string accessToken, ILogger<ZerodhaMarketDataFeed>? logger = null)
    {
        _apiKey = apiKey;
        _accessToken = accessToken;
        _logger = logger;
        _tickChannel = Channel.CreateUnbounded<RawTick>(new UnboundedChannelOptions
        {
            SingleReader = false,
            SingleWriter = true
        });
    }

    public string BrokerId => "Zerodha";
    public ChannelReader<RawTick> Ticks => _tickChannel.Reader;

    public Task ConnectAsync(CancellationToken cancellationToken = default)
    {
        if (_ticker is not null)
            return Task.CompletedTask;

        _ticker = new Ticker(_apiKey, _accessToken);

        _ticker.OnConnect += () => _logger?.LogInformation("Zerodha ticker connected.");
        _ticker.OnClose += () =>
        {
            _logger?.LogInformation("Zerodha ticker closed.");
            _tickChannel.Writer.TryComplete();
        };
        _ticker.OnError += msg => _logger?.LogWarning("Zerodha ticker error: {Message}", msg);
        _ticker.OnReconnect += () => _logger?.LogInformation("Zerodha ticker reconnecting...");
        _ticker.OnNoReconnect += () => _logger?.LogWarning("Zerodha ticker giving up on reconnect.");

        _ticker.OnTick += OnTick;
        _ticker.OnOrderUpdate += _ => { };

        _ticker.EnableReconnect(Interval: 5, Retries: 50);

        return Task.Run(() =>
        {
            cancellationToken.ThrowIfCancellationRequested();
            _ticker.Connect();
        }, cancellationToken);
    }

    public Task SubscribeAsync(IReadOnlyList<string> instrumentTokens, CancellationToken cancellationToken = default)
    {
        if (_ticker is null)
            throw new InvalidOperationException("Call ConnectAsync before SubscribeAsync.");

        if (instrumentTokens.Count == 0)
            return Task.CompletedTask;

        var tokens = instrumentTokens
            .Select(t => uint.TryParse(t, out var id) ? id : throw new FormatException($"Invalid instrument token: {t}"))
            .ToArray();

        return Task.Run(() =>
        {
            cancellationToken.ThrowIfCancellationRequested();
            _ticker.Subscribe(tokens);
            _ticker.SetMode(tokens, Constants.MODE_FULL);
        }, cancellationToken);
    }

    private void OnTick(Tick tick)
    {
        var ts = tick.Timestamp ?? tick.LastTradeTime ?? DateTime.UtcNow;
        if (ts.Kind == DateTimeKind.Unspecified)
            ts = DateTime.SpecifyKind(ts, DateTimeKind.Utc);
        else
            ts = ts.ToUniversalTime();

        decimal? bid = tick.Bids is { Length: > 0 } ? tick.Bids[0].Price : null;
        decimal? ask = tick.Offers is { Length: > 0 } ? tick.Offers[0].Price : null;

        var raw = new RawTick(
            BrokerId: BrokerId,
            InstrumentToken: tick.InstrumentToken.ToString(),
            Symbol: string.Empty,
            Exchange: string.Empty,
            Timestamp: ts,
            LastPrice: tick.LastPrice,
            Volume: tick.Volume,
            BidPrice: bid,
            AskPrice: ask,
            OpenInterest: tick.OI > 0 ? (decimal?)tick.OI : null);

        _tickChannel.Writer.TryWrite(raw);
    }

    public async ValueTask DisposeAsync()
    {
        if (_disposed)
            return;

        _disposed = true;

        if (_ticker is not null)
        {
            try
            {
                _ticker.OnTick -= OnTick;
                _ticker.Close();
            }
            catch (Exception ex)
            {
                _logger?.LogWarning(ex, "Error closing Zerodha ticker.");
            }

            _ticker = null;
        }

        _tickChannel.Writer.TryComplete();
        await Task.CompletedTask;
    }
}
