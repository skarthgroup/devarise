using System.Net.WebSockets;
using System.Threading.Channels;
using Devarise.MarketData.Abstractions;

namespace Devarise.Adapters.Dhan;

/// <summary>
/// Dhan WebSocket market data feed.
/// Dhan uses binary protocol at wss://api-feed.dhan.co - full implementation requires binary parsing.
/// This adapter provides the interface; implement binary protocol per Dhan docs when ready.
/// </summary>
public sealed class DhanMarketDataFeed : IMarketDataFeed
{
    private readonly string _accessToken;
    private readonly Channel<RawTick> _tickChannel;
    private ClientWebSocket? _webSocket;
    private bool _disposed;

    public DhanMarketDataFeed(string accessToken)
    {
        _accessToken = accessToken;
        _tickChannel = Channel.CreateUnbounded<RawTick>(new UnboundedChannelOptions
        {
            SingleReader = false,
            SingleWriter = true
        });
    }

    public string BrokerId => "Dhan";
    public ChannelReader<RawTick> Ticks => _tickChannel.Reader;

    public async Task ConnectAsync(CancellationToken cancellationToken = default)
    {
        _webSocket = new ClientWebSocket();
        await _webSocket.ConnectAsync(new Uri("wss://api-feed.dhan.co"), cancellationToken);

        // TODO: Send auth message (binary format per Dhan docs)
        // TODO: Start receive loop to parse binary ticks and push to _tickChannel
        // For now, mark as connected - implement full binary protocol when integrating
    }

    public Task SubscribeAsync(IReadOnlyList<string> instrumentTokens, CancellationToken cancellationToken = default)
    {
        // TODO: Send subscribe message in Dhan binary format
        return Task.CompletedTask;
    }

    public async ValueTask DisposeAsync()
    {
        if (_disposed) return;

        if (_webSocket?.State == WebSocketState.Open)
            await _webSocket.CloseAsync(WebSocketCloseStatus.NormalClosure, "Closing", CancellationToken.None);

        _webSocket?.Dispose();
        _tickChannel.Writer.TryComplete();
        _disposed = true;
    }
}
