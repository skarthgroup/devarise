# Build stage
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copy solution and project files for restore
COPY Devarise.sln ./
COPY src/Devarise.Domain/Devarise.Domain.csproj src/Devarise.Domain/
COPY src/Devarise.MarketData.Abstractions/Devarise.MarketData.Abstractions.csproj src/Devarise.MarketData.Abstractions/
COPY src/Devarise.Contracts/Devarise.Contracts.csproj src/Devarise.Contracts/
COPY src/Devarise.Infrastructure.Redis/Devarise.Infrastructure.Redis.csproj src/Devarise.Infrastructure.Redis/
COPY src/Devarise.Adapters.Zerodha/Devarise.Adapters.Zerodha.csproj src/Devarise.Adapters.Zerodha/
COPY src/Devarise.Adapters.Dhan/Devarise.Adapters.Dhan.csproj src/Devarise.Adapters.Dhan/
COPY src/Devarise.MarketDataWorker/Devarise.MarketDataWorker.csproj src/Devarise.MarketDataWorker/

RUN dotnet restore Devarise.sln

# Copy source and build
COPY . .
WORKDIR /src/src/Devarise.MarketDataWorker
RUN dotnet publish -c Release -o /app/publish --no-restore

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

# Non-root user for security
RUN adduser --disabled-password --gecos "" appuser && chown -R appuser /app
USER appuser

COPY --from=build /app/publish .

# Health check port (default 8080 for k8s)
ENV ASPNETCORE_URLS=http://+:8080

EXPOSE 8080

ENTRYPOINT ["dotnet", "Devarise.MarketDataWorker.dll"]
