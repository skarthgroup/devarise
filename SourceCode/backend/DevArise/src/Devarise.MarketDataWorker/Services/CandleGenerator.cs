using System.Collections.Concurrent;
using Devarise.Contracts.Services;
using Devarise.Domain.MarketData;

namespace Devarise.MarketDataWorker.Services;

/// <summary>
/// Aggregates ticks into OHLC candles for 1m, 5m, and 15m timeframes.
/// </summary>
public sealed class CandleGenerator : ICandleGenerator
{
    private readonly ConcurrentDictionary<string, CandleBuilder> _builders = new();

    public IReadOnlyList<CandleTimeFrame> SupportedTimeFrames { get; } =
        [CandleTimeFrame.OneMinute, CandleTimeFrame.FiveMinutes, CandleTimeFrame.FifteenMinutes];

    public async IAsyncEnumerable<Candle> ProcessTickAsync(Tick tick, [System.Runtime.CompilerServices.EnumeratorCancellation] CancellationToken cancellationToken = default)
    {
        var key = tick.InstrumentId.ToNormalizedKey();

        foreach (var timeFrame in SupportedTimeFrames)
        {
            var builderKey = $"{key}:{timeFrame}";
            var builder = _builders.GetOrAdd(builderKey, _ => new CandleBuilder(timeFrame));

            if (builder.TryAddTick(tick, out var completedCandle) && completedCandle is { } candle)
            {
                yield return candle;
            }
        }

        await Task.CompletedTask;
    }

    private sealed class CandleBuilder
    {
        private readonly CandleTimeFrame _timeFrame;
        private readonly int _intervalMinutes;
        private DateTime _currentOpenTime;
        private decimal _open;
        private decimal _high;
        private decimal _low;
        private decimal _close;
        private long _volume;
        private bool _initialized;

        public CandleBuilder(CandleTimeFrame timeFrame)
        {
            _timeFrame = timeFrame;
            _intervalMinutes = timeFrame switch
            {
                CandleTimeFrame.OneMinute => 1,
                CandleTimeFrame.FiveMinutes => 5,
                CandleTimeFrame.FifteenMinutes => 15,
                _ => 1
            };
        }

        public bool TryAddTick(Tick tick, out Candle? completedCandle)
        {
            completedCandle = null;
            var tickTime = TruncateToInterval(tick.Timestamp);

            if (!_initialized)
            {
                _currentOpenTime = tickTime;
                _open = _high = _low = _close = tick.LastPrice;
                _volume = tick.Volume;
                _initialized = true;
                return false;
            }

            if (tickTime == _currentOpenTime)
            {
                _high = Math.Max(_high, tick.LastPrice);
                _low = Math.Min(_low, tick.LastPrice);
                _close = tick.LastPrice;
                _volume += tick.Volume;
                return false;
            }

            if (tickTime > _currentOpenTime)
            {
                completedCandle = new Candle(
                    tick.InstrumentId,
                    _timeFrame,
                    _currentOpenTime,
                    _open,
                    _high,
                    _low,
                    _close,
                    _volume);

                _currentOpenTime = tickTime;
                _open = _high = _low = _close = tick.LastPrice;
                _volume = tick.Volume;
                return true;
            }

            return false;
        }

        private DateTime TruncateToInterval(DateTime timestamp)
        {
            var ticks = timestamp.Ticks - (timestamp.Ticks % TimeSpan.TicksPerMinute);
            var baseTime = new DateTime(ticks, DateTimeKind.Utc);
            var minutes = baseTime.Minute / _intervalMinutes * _intervalMinutes;
            return new DateTime(baseTime.Year, baseTime.Month, baseTime.Day, baseTime.Hour, minutes, 0, DateTimeKind.Utc);
        }
    }
}
