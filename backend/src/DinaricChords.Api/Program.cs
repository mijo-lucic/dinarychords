using System.Net;
using System.Text.Json;
using System.Text.Json.Serialization;
using DinaricChords.Api.Features.Arrangements;
using DinaricChords.Api.Features.Catalog;
using DinaricChords.Api.Features.Identity;
using DinaricChords.Api.Features.Search;
using DinaricChords.Catalog.Domain;
using DinaricChords.Infrastructure.Persistence;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;

var migrate = args.Contains("--migrate", StringComparer.Ordinal);
var seedDemo = args.Contains("--seed-demo", StringComparer.Ordinal);
var rebuildSearch = args.Contains("--rebuild-search", StringComparer.Ordinal);
var configureIdentity = args.Contains("--configure-identity", StringComparer.Ordinal);
var grantAdministrator = args.Contains("--grant-administrator", StringComparer.Ordinal);
var maintenance = migrate || seedDemo || rebuildSearch || configureIdentity || grantAdministrator;
var builder = WebApplication.CreateBuilder(args.Where(arg => arg is not ("--migrate" or "--seed-demo"
    or "--rebuild-search" or "--configure-identity" or "--grant-administrator")).ToArray());
if (seedDemo && !builder.Environment.IsDevelopment())
{
    Console.Error.WriteLine(
        "Demo data can only be seeded in Development. For local seeding, pass --environment Development after the dotnet run -- separator.");
    return 1;
}

var connectionString = builder.Configuration.GetConnectionString("DinaricChordsDb");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "Configure ConnectionStrings:DinaricChordsDb with a PostgreSQL connection string. "
        + "Use .NET User Secrets for local development or ConnectionStrings__DinaricChordsDb for deployment.");
}

var localExpo = builder.Configuration.GetValue<bool>("Identity:LocalExpo");
if (localExpo)
{
    builder.ConfigureLocalExpoIdentity(connectionString);
}

builder.Services.AddCatalogStorage(connectionString);
builder.Services.AddSingleton(TimeProvider.System);
var identity = builder.AddAccountIdentity();
builder.Logging.AddFilter("Microsoft.AspNetCore.Hosting.Diagnostics", LogLevel.Warning);
builder.Logging.AddFilter("OpenIddict", LogLevel.Warning);
var proxy = builder.Configuration["Proxy:KnownAddress"];
if (!string.IsNullOrEmpty(proxy))
{
    if (!IPAddress.TryParse(proxy, out var address))
    {
        throw new InvalidOperationException("Proxy:KnownAddress must be the IP address of the reverse proxy.");
    }
    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.KnownIPNetworks.Clear();
        options.KnownProxies.Clear();
        options.KnownProxies.Add(address);
    });
}
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.NumberHandling = JsonNumberHandling.Strict;
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter<SubmissionStatus>(JsonNamingPolicy.CamelCase, allowIntegerValues: false));
});
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi(AccountOpenApi.Describe);

await using var app = builder.Build();
var prepareLocalExpo = localExpo && !maintenance;
if (maintenance || prepareLocalExpo)
{
    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<DinaricChordsDbContext>();
    if (migrate || prepareLocalExpo)
    {
        await db.Database.MigrateAsync();
    }

    if (seedDemo)
    {
        await DemoCatalogSeed.SeedAsync(db, CancellationToken.None);
    }
    if (rebuildSearch)
    {
        await db.Database.ExecuteSqlRawAsync("SELECT search.rebuild_documents()");
    }
    if (configureIdentity || prepareLocalExpo)
    {
        await IdentityProvisioning.ConfigureAsync(scope.ServiceProvider, identity, app.Environment.IsDevelopment());
    }
    if (grantAdministrator)
    {
        await IdentityProvisioning.GrantAdministratorAsync(scope.ServiceProvider, identity);
    }

    if (maintenance)
    {
        return 0;
    }
}

if (!string.IsNullOrEmpty(proxy))
{
    app.UseForwardedHeaders();
}
app.UseExceptionHandler();
app.UseStatusCodePages();
app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments(SubmissionEndpoints.Path))
    {
        context.Response.Headers.CacheControl = "no-store";
    }
    await next();
});
if (identity.Enabled)
{
    app.UseWhen(context => context.Request.Path.StartsWithSegments("/api/v1/users")
        || context.Request.Path.StartsWithSegments("/api/v1/session") || context.Request.Path.StartsWithSegments(SubmissionEndpoints.Path),
        branch => branch.UseCors(IdentitySetup.BrowserCors));
}
app.UseRateLimiter();
if (identity.Enabled)
{
    app.UseStaticFiles();
    app.Use(async (context, next) =>
    {
        var path = context.Request.Path;
        if ((!identity.RegistrationEnabled && path.StartsWithSegments("/Identity/Account/Register")) ||
            (!identity.Smtp.IsConfigured && (path.StartsWithSegments("/Identity/Account/ForgotPassword") ||
                path.StartsWithSegments("/Identity/Account/ResendEmailConfirmation"))))
        {
            context.Response.StatusCode = 404;
            return;
        }
        if (path.StartsWithSegments("/Identity") || path.StartsWithSegments("/connect") || path.StartsWithSegments("/session")
            || path.StartsWithSegments("/api/v1/users") || path.StartsWithSegments("/api/v1/session"))
        {
            context.Response.Headers.CacheControl = "no-store";
        }
        if (path.StartsWithSegments("/Identity/Account/ResetPassword"))
        {
            context.Response.Headers["Referrer-Policy"] = "no-referrer";
        }
        await next();
    });
    app.MapRazorPages();
    app.MapOidcEndpoints(identity);
}
app.UseAuthentication();
app.UseAuthorization();
app.MapHealthChecks("/health");
app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains(StorageRegistration.ReadinessTag)
});
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

var v1 = app.MapGroup("/api/v1");
var songs = v1.MapGroup("/songs").WithTags("Catalog");
songs.MapCatalogEndpoints();
songs.MapSongArrangementsEndpoint();
app.MapChordWebEndpoints();
v1.MapGroup("/artists").WithTags("Catalog").MapArtistEndpoints();
v1.MapGroup("/arrangements").WithTags("Arrangements").MapArrangementEndpoints();
v1.MapGroup("/search").WithTags("Search").MapSearchEndpoints();
v1.MapAccountEndpoints();
v1.MapSubmissionEndpoints();
await app.RunAsync();
return 0;

public partial class Program { }
