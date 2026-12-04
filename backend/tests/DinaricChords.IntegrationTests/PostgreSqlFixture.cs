using DinaricChords.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Testcontainers.PostgreSql;
using Xunit;

namespace DinaricChords.IntegrationTests;

public sealed class PostgreSqlFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer container = new PostgreSqlBuilder("postgres:18-alpine")
        .WithDatabase("catalog_tests")
        .WithUsername("catalog_tests")
        .WithPassword(Guid.NewGuid().ToString("N"))
        .Build();

    public string ConnectionString => container.GetConnectionString();

    public Task InitializeAsync() => container.StartAsync();

    public Task DisposeAsync() => container.DisposeAsync().AsTask();

    public async Task<DinaricChordsDbContext> CreateEmptyDatabaseAsync()
    {
        var databaseName = $"test_{Guid.NewGuid():N}";
        await using var connection = new NpgsqlConnection(ConnectionString);
        await connection.OpenAsync();
        // The interpolated name is generated here from a GUID and contains only identifier characters.
        await using var command = new NpgsqlCommand($"CREATE DATABASE {databaseName}", connection);
        await command.ExecuteNonQueryAsync();

        var options = new NpgsqlConnectionStringBuilder(ConnectionString) { Database = databaseName };
        return new DinaricChordsDbContext(new DbContextOptionsBuilder<DinaricChordsDbContext>()
            .UseNpgsql(options.ConnectionString)
            .Options);
    }
}
