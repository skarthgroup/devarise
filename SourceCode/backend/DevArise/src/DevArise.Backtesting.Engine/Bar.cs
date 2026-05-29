namespace DevArise.Backtesting.Engine;

public readonly record struct Bar(
    DateTimeOffset TimestampUtc,
    double Open,
    double High,
    double Low,
    double Close,
    double Volume);
