namespace DevArise.Backtesting.Engine;

public static class BuyHoldBacktest
{
    /// <summary>
    /// Minimal Phase-1 simulation: buy 1 unit at the first bar's close, hold to the end.
    /// </summary>
    public static IReadOnlyDictionary<string, double> Run(IReadOnlyList<Bar> bars)
    {
        if (bars.Count < 2)
            return new Dictionary<string, double>
            {
                ["bar_count"] = bars.Count,
                ["total_return"] = 0d,
                ["max_drawdown"] = 0d,
            };

        var entry = bars[0].Close;
        var qty = 1d;

        var equity = new double[bars.Count];
        for (var i = 0; i < bars.Count; i++)
            equity[i] = qty * bars[i].Close;

        var totalReturn = (equity[^1] / equity[0]) - 1d;

        var peak = equity[0];
        var maxDd = 0d;
        for (var i = 0; i < equity.Length; i++)
        {
            peak = Math.Max(peak, equity[i]);
            var dd = peak > 0 ? (equity[i] / peak) - 1d : 0d; // negative
            maxDd = Math.Min(maxDd, dd);
        }

        return new Dictionary<string, double>
        {
            ["bar_count"] = bars.Count,
            ["entry_price"] = entry,
            ["exit_price"] = bars[^1].Close,
            ["total_return"] = totalReturn,
            ["max_drawdown"] = Math.Abs(maxDd),
            ["final_equity"] = equity[^1],
        };
    }
}
