using DevArise.Backtesting.Engine;
using DevArise.Backtesting.Runner;

var builder = Host.CreateApplicationBuilder(args);

builder.Services.Configure<BacktestingDataOptions>(builder.Configuration.GetSection(BacktestingDataOptions.SectionName));
builder.Services.AddSingleton<ZerodhaKiteHistoricalClient>();

builder.Services.AddHostedService<Worker>();

var host = builder.Build();
host.Run();
