using Devarise.Contracts.Services;
using Devarise.Domain.MarketData;
using RawTick = Devarise.MarketData.Abstractions.RawTick;

namespace Devarise.MarketDataWorker.Services;

/// <summary>
/// Normalizes raw broker ticks to the platform's standard Tick format.
/// </summary>
public sealed class TickNormalizer : ITickNormalizer
{
    public Tick Normalize(RawTick rawTick)
    {
        var instrumentId = new InstrumentId(
            Broker: rawTick.BrokerId,
            Symbol: rawTick.Symbol,
            Exchange: rawTick.Exchange,
            BrokerToken: rawTick.InstrumentToken);

        return new Tick(
            InstrumentId: instrumentId,
            Timestamp: rawTick.Timestamp.Kind == DateTimeKind.Unspecified
                ? DateTime.SpecifyKind(rawTick.Timestamp, DateTimeKind.Utc)
                : rawTick.Timestamp.ToUniversalTime(),
            LastPrice: rawTick.LastPrice,
            Volume: rawTick.Volume,
            BidPrice: rawTick.BidPrice,
            AskPrice: rawTick.AskPrice,
            OpenInterest: rawTick.OpenInterest);
    }
}
