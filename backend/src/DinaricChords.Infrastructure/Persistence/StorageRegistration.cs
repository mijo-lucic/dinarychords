using DinaricChords.Arrangements.Application;
using DinaricChords.Catalog.Application;
using DinaricChords.Search.Application;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace DinaricChords.Infrastructure.Persistence;

public static class StorageRegistration
{
    public const string ReadinessTag = "ready";

    public static IServiceCollection AddCatalogStorage(this IServiceCollection services, string connectionString)
    {
        services.AddDbContext<DinaricChordsDbContext>(options => options.UseNpgsql(connectionString));
        services.AddScoped<ICatalogQueries, CatalogQueries>();
        services.AddScoped<ISongSubmissions, SongSubmissions>();
        services.AddScoped<IArrangementQueries, ArrangementQueries>();
        services.AddScoped<ISearchQueries, SearchQueries>();
        services.AddHealthChecks().AddCheck<CatalogDatabaseHealthCheck>("postgresql", tags: [ReadinessTag]);
        return services;
    }

    private sealed class CatalogDatabaseHealthCheck(DinaricChordsDbContext db) : IHealthCheck
    {
        public async Task<HealthCheckResult> CheckHealthAsync(
            HealthCheckContext context,
            CancellationToken cancellationToken = default) =>
            await db.Database.CanConnectAsync(cancellationToken)
                ? HealthCheckResult.Healthy()
                : HealthCheckResult.Unhealthy("PostgreSQL is unavailable.");
    }
}
