using KiteConnect;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton(sp =>
{
    var cfg = sp.GetRequiredService<IConfiguration>();
    var path = cfg["Zerodha:CallbackPath"] ?? "/auth/zerodha/callback";
    return new ZerodhaOAuthOptions(
        cfg["Zerodha:ApiKey"] ?? "",
        cfg["Zerodha:ApiSecret"] ?? "",
        path.TrimStart('/'));
});

var app = builder.Build();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.MapGet("/auth/zerodha", (HttpContext http, ZerodhaOAuthOptions opts, ILoggerFactory logFactory) =>
{
    var logger = logFactory.CreateLogger("ZerodhaOAuth");
    if (string.IsNullOrWhiteSpace(opts.ApiKey))
        return Results.Problem("Zerodha:ApiKey is not configured.", statusCode: 500);

    var callbackUrl = BuildCallbackUrl(http, opts.CallbackPathSegment);
    logger.LogInformation("Zerodha login redirect; register this redirect URL in Kite app settings: {Callback}", callbackUrl);
    var loginUrl = $"https://kite.zerodha.com/connect/login?api_key={Uri.EscapeDataString(opts.ApiKey)}&v=3";
    return Results.Redirect(loginUrl);
});

app.MapGet("/auth/zerodha/callback", async (HttpRequest request, ZerodhaOAuthOptions opts, ILogger<Program> logger, CancellationToken ct) =>
{
    var requestToken = request.Query["request_token"].ToString();
    if (string.IsNullOrWhiteSpace(requestToken))
        return Results.BadRequest(new { error = "Missing request_token query parameter." });

    if (string.IsNullOrWhiteSpace(opts.ApiKey) || string.IsNullOrWhiteSpace(opts.ApiSecret))
        return Results.Problem("Zerodha:ApiKey and Zerodha:ApiSecret are required.", statusCode: 500);

    try
    {
        var kite = new Kite(opts.ApiKey);
        var session = await Task.Run(() => kite.GenerateSession(requestToken, opts.ApiSecret), ct);

        return Results.Ok(new
        {
            accessToken = session.AccessToken,
            publicToken = session.PublicToken,
            loginTime = session.LoginTime,
            message = "Copy accessToken into appsettings or user secrets for the runner / historical client."
        });
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Zerodha session exchange failed.");
        return Results.Problem("Session exchange failed. Check api_secret and that request_token is fresh.", statusCode: 400);
    }
});

app.Run();

static string BuildCallbackUrl(HttpContext http, string callbackPathSegment)
{
    var path = callbackPathSegment.StartsWith('/') ? callbackPathSegment : "/" + callbackPathSegment;
    return $"{http.Request.Scheme}://{http.Request.Host}{path}";
}

internal sealed record ZerodhaOAuthOptions(string ApiKey, string ApiSecret, string CallbackPathSegment);
