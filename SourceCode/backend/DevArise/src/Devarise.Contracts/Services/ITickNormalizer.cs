using Devarise.Domain.MarketData;
using RawTick = Devarise.MarketData.Abstractions.RawTick;

namespace Devarise.Contracts.Services;

/// <summary>
/// Converts raw broker ticks to normalized domain ticks.
/// </summary>
public interface ITickNormalizer
{
    /// <summary>
    /// Normalize a raw tick from any broker to the standard Tick format.
    /// </summary>
    Tick Normalize(RawTick rawTick);
}
