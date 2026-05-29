namespace Devarise.Domain.MarketData;

/// <summary>
/// Identifies an instrument across brokers and exchanges.
/// </summary>
/// <param name="Broker">Broker source (e.g., Zerodha, Dhan, Binance).</param>
/// <param name="Symbol">Trading symbol.</param>
/// <param name="Exchange">Exchange code (e.g., NSE, BSE, BINANCE).</param>
/// <param name="BrokerToken">Broker-specific instrument token (optional).</param>
public readonly record struct InstrumentId(
    string Broker,
    string Symbol,
    string Exchange,
    string? BrokerToken = null)
{
    public string ToNormalizedKey() => $"{Broker}:{Exchange}:{Symbol}";
}
