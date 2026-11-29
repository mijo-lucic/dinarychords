using DinaricChords.Api;
using DinaricChords.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

var migrate = args.Contains("--migrate", StringComparer.Ordinal);
var seedDemo = args.Contains("--seed-demo", StringComparer.Ordinal);
var builder = WebApplication.CreateBuilder(args.Where(arg => arg is not ("--migrate" or "--seed-demo")).ToArray());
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

builder.Services.AddCatalogStorage(connectionString);
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();

await using var app = builder.Build();
if (migrate || seedDemo)
{
    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<DinaricChordsDbContext>();
    if (migrate)
    {
        await db.Database.MigrateAsync();
    }

    if (seedDemo)
    {
        await DemoCatalogSeed.SeedAsync(db, CancellationToken.None);
    }

    return 0;
}

app.UseExceptionHandler();
app.UseStatusCodePages();
app.MapHealthChecks("/health");
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapCatalogEndpoints();
await app.RunAsync();
return 0;
