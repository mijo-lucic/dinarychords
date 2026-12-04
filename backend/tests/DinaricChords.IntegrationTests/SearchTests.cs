using System.Net;
using System.Text.Json;
using DinaricChords.Catalog.Domain;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace DinaricChords.IntegrationTests;

public sealed class SearchTests(PostgreSqlFixture postgres) : IClassFixture<PostgreSqlFixture>
{
    [Fact]
    public async Task RegionalSearchMatchesAliasesCyrillicPunctuationAndTyposWithoutLeakingStaleRows()
    {
        await using var database = await postgres.CreateEmptyDatabaseAsync();
        await database.Database.MigrateAsync();
        var artist = new Artist(Guid.NewGuid(), "Đorđe Žubor", "djordje-zubor");
        var song = new Song(Guid.NewGuid(), artist.Id, "D-moll u zoru", "d-moll-u-zoru", isPublished: true);
        var privateSong = new Song(Guid.NewGuid(), artist.Id, "D-moll u sjeni", "d-moll-u-sjeni");
        var alias = new ArtistAlias(Guid.NewGuid(), artist.Id, "Sedefni vjetar");
        database.AddRange(artist, song, privateSong, alias);
        await database.SaveChangesAsync();
        // Exercise the same source normalization when rebuilding a populated catalog.
        await database.Database.ExecuteSqlRawAsync("SELECT search.rebuild_documents()");

        await using var api = new CatalogApiFactory(database.Database.GetConnectionString()!);
        using var http = api.CreateClient();
        using var empty = await http.GetAsync("/api/v1/search?q=%20");
        Assert.Equal(HttpStatusCode.BadRequest, empty.StatusCode);

        foreach (var query in new[] { "Djordje Zubor", "Ђорђе Жубор", "Sedefni vjetar", "Sedefni vjetr" })
        {
            using var result = await SearchAsync(http, query, 1);
            var first = Assert.Single(result.RootElement.GetProperty("items").EnumerateArray());
            Assert.Equal(artist.Id, first.GetProperty("id").GetGuid());
            Assert.Equal(artist.Name, first.GetProperty("title").GetString());
            Assert.Equal("artist", first.GetProperty("kind").GetString());
            Assert.Equal(2, result.RootElement.GetProperty("nextPage").GetInt32());
        }

        using (var result = await SearchAsync(http, "D mol", 1))
        {
            var hit = Assert.Single(result.RootElement.GetProperty("items").EnumerateArray());
            Assert.Equal(song.Id, hit.GetProperty("id").GetGuid());
            Assert.False(hit.GetProperty("hasPublicArrangement").GetBoolean());
            Assert.Equal(JsonValueKind.Null, result.RootElement.GetProperty("nextPage").ValueKind);
        }

        // Simulate a stale projection across a withdrawal and verify the read-side safeguard.
        await database.Database.ExecuteSqlInterpolatedAsync($"""
            ALTER TABLE catalog.songs DISABLE TRIGGER search_sync_song;
            UPDATE catalog.songs SET is_published = false WHERE id = {song.Id};
            ALTER TABLE catalog.songs ENABLE TRIGGER search_sync_song;
            """);
        using var stale = await SearchAsync(http, "D mol", 1);
        Assert.Empty(stale.RootElement.GetProperty("items").EnumerateArray());
        Assert.Equal(JsonValueKind.Null, stale.RootElement.GetProperty("nextPage").ValueKind);
    }

    private static async Task<JsonDocument> SearchAsync(HttpClient http, string query, int pageSize)
    {
        using var response = await http.GetAsync($"/api/v1/search?q={Uri.EscapeDataString(query)}&pageSize={pageSize}");
        response.EnsureSuccessStatusCode();
        await using var body = await response.Content.ReadAsStreamAsync();
        return await JsonDocument.ParseAsync(body);
    }
}
