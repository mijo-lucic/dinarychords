using System.Net;
using System.Text.Json;
using DinaricChords.Arrangements.Domain;
using DinaricChords.Catalog.Domain;
using DinaricChords.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Xunit;

namespace DinaricChords.IntegrationTests;

public sealed class CatalogContractTests(PostgreSqlFixture postgres) : IClassFixture<PostgreSqlFixture>, IAsyncLifetime
{
    private const string Songs = "/api/v1/songs";
    private DinaricChordsDbContext database = null!;
    private CatalogApiFactory api = null!;
    private HttpClient client = null!;

    public async Task InitializeAsync()
    {
        database = await postgres.CreateEmptyDatabaseAsync();
        await database.Database.MigrateAsync();
        api = new CatalogApiFactory(database.Database.GetConnectionString()!);
        client = api.CreateClient();
    }

    public async Task DisposeAsync()
    {
        client?.Dispose();
        if (api is not null)
        {
            await api.DisposeAsync();
        }

        if (database is not null)
        {
            await database.DisposeAsync();
        }
    }

    [Fact]
    public async Task SongPagesUseStableSlugOrderingAndExistingDefaults()
    {
        var firstArtist = new Artist(Guid.NewGuid(), "Žar u magli", "zar-u-magli");
        var secondArtist = new Artist(Guid.NewGuid(), "Zeleni oblak", "zeleni-oblak");
        var expected = Enumerable.Range(0, 26)
            .Select(index => new Song(Guid.NewGuid(), index < 25 ? firstArtist.Id : secondArtist.Id,
                $"Demo pjesma {index}", index < 25 ? $"song-{index:00}" : "aaa", isPublished: true))
            .ToArray();
        database.AddRange(secondArtist, firstArtist,
            new Song(Guid.NewGuid(), firstArtist.Id, "Privatna pjesma", "aaa"));
        database.AddRange(expected.Reverse());
        await database.SaveChangesAsync();

        using var firstPage = await ReadJsonAsync(Songs);
        Assert.Equal(2, firstPage.RootElement.GetProperty("nextPage").GetInt32());
        var items = firstPage.RootElement.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(expected.Take(25).Select(song => song.Id), items.Select(song => song.GetProperty("id").GetGuid()));
        Assert.Equal("Žar u magli", items[0].GetProperty("artist").GetString());
        Assert.Equal("zar-u-magli", items[0].GetProperty("artistSlug").GetString());
        Assert.Equal("song-00", items[0].GetProperty("songSlug").GetString());
        Assert.Equal(expected[0].Title, items[0].GetProperty("title").GetString());

        using var secondPage = await ReadJsonAsync($"{Songs}?page=2&pageSize=25");
        var last = Assert.Single(secondPage.RootElement.GetProperty("items").EnumerateArray());
        Assert.Equal(expected[^1].Id, last.GetProperty("id").GetGuid());
        Assert.Equal(JsonValueKind.Null, secondPage.RootElement.GetProperty("nextPage").ValueKind);

        using var emptyPage = await ReadJsonAsync($"{Songs}?page=3&pageSize=25");
        Assert.Empty(emptyPage.RootElement.GetProperty("items").EnumerateArray());
        Assert.Equal(JsonValueKind.Null, emptyPage.RootElement.GetProperty("nextPage").ValueKind);
    }

    [Theory]
    [InlineData("pageSize=0", "pageSize")]
    [InlineData("pageSize=101", "pageSize")]
    [InlineData("page=0", "page")]
    [InlineData("page=2147483647&pageSize=100", "page")]
    public async Task PagingBoundsReturnValidationProblems(string query, string field)
    {
        using var problem = await ReadJsonAsync($"{Songs}?{query}", HttpStatusCode.BadRequest);
        Assert.Equal(400, problem.RootElement.GetProperty("status").GetInt32());
        Assert.NotEmpty(problem.RootElement.GetProperty("errors").GetProperty(field).EnumerateArray());
    }

    [Fact]
    public async Task ArtistFiltersCombineBeforePagingAndRespectRegionalInitials()
    {
        var latin = new Artist(Guid.NewGuid(), "Džepni orkestar", "dzepni-orkestar");
        var cyrillic = new Artist(Guid.NewGuid(), "Џепни састав", "dzepni-sastav");
        var other = new Artist(Guid.NewGuid(), "Drugi sastav", "drugi-sastav");
        var orchestra = new Song(Guid.NewGuid(), latin.Id, "Jutro", "jutro", isPublished: true);
        var band = new Song(Guid.NewGuid(), cyrillic.Id, "Rijeka", "rijeka", isPublished: true);
        database.AddRange(latin, cyrillic, other, orchestra, band,
            new Song(Guid.NewGuid(), other.Id, "Džepni orkestar", "dzepni-orkestar", isPublished: true),
            new Song(Guid.NewGuid(), latin.Id, "Privatna pjesma", "aaa"));
        await database.SaveChangesAsync();

        const string filters = "artist=ZEPNI&initial=D%C5%BD&pageSize=1";
        using var first = await ReadJsonAsync($"{Songs}?{filters}");
        Assert.Equal(2, first.RootElement.GetProperty("nextPage").GetInt32());
        Assert.Equal(orchestra.Id, Assert.Single(first.RootElement.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());

        using var second = await ReadJsonAsync($"{Songs}?{filters}&page=2");
        Assert.Equal(JsonValueKind.Null, second.RootElement.GetProperty("nextPage").ValueKind);
        Assert.Equal(band.Id, Assert.Single(second.RootElement.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());

        using var byName = await ReadJsonAsync($"{Songs}?artist=zepni");
        Assert.Equal(new[] { orchestra.Id, band.Id },
            byName.RootElement.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("id").GetGuid()));

        using var otherInitial = await ReadJsonAsync($"{Songs}?initial=D");
        Assert.Equal(other.Slug, Assert.Single(otherInitial.RootElement.GetProperty("items").EnumerateArray()).GetProperty("artistSlug").GetString());

        using var invalidInitial = await ReadJsonAsync($"{Songs}?initial=ABC", HttpStatusCode.BadRequest);
        Assert.NotEmpty(invalidInitial.RootElement.GetProperty("errors").GetProperty("initial").EnumerateArray());
    }

    [Fact]
    public async Task GenreFiltersMatchAnyPublishedLabelBeforePaging()
    {
        var artist = new Artist(Guid.NewGuid(), "Vrtni sastav", "vrtni-sastav");
        var other = new Artist(Guid.NewGuid(), "Zeleni oblak", "zeleni-oblak");
        var first = new Song(Guid.NewGuid(), artist.Id, "Jutro", "jutro", isPublished: true)
        {
            Genres = ["Folk", "Alternativni rok"]
        };
        var second = new Song(Guid.NewGuid(), artist.Id, "Rijeka", "rijeka", isPublished: true)
        {
            Genres = ["Rok"]
        };
        database.AddRange(artist, other, first, second,
            new Song(Guid.NewGuid(), artist.Id, "Bez žanra", "bez-zanra", isPublished: true),
            new Song(Guid.NewGuid(), artist.Id, "Privatna pjesma", "aaa") { Genres = ["Rok"] },
            new Song(Guid.NewGuid(), other.Id, "Druga pjesma", "druga", isPublished: true) { Genres = ["Rok"] });
        await database.SaveChangesAsync();

        const string filters = "artist=vrtni&initial=V&genre=%20ROK%20&pageSize=1";
        using var page = await ReadJsonAsync($"{Songs}?{filters}");
        Assert.Equal(first.Id, Assert.Single(page.RootElement.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());
        Assert.Equal(2, page.RootElement.GetProperty("nextPage").GetInt32());

        using var next = await ReadJsonAsync($"{Songs}?{filters}&page=2");
        Assert.Equal(second.Id, Assert.Single(next.RootElement.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());
        Assert.Equal(JsonValueKind.Null, next.RootElement.GetProperty("nextPage").ValueKind);

        using var missing = await ReadJsonAsync($"{Songs}?genre=%25");
        Assert.Empty(missing.RootElement.GetProperty("items").EnumerateArray());
        using var invalid = await ReadJsonAsync($"{Songs}?genre={new string('a', 51)}", HttpStatusCode.BadRequest);
        Assert.NotEmpty(invalid.RootElement.GetProperty("errors").GetProperty("genre").EnumerateArray());

        using var exact = await ReadJsonAsync($"{Songs}?genre=ROK&exactGenre=true&artist=vrtni");
        Assert.Equal(second.Id, Assert.Single(exact.RootElement.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task SongGenrePagesListOnlyDistinctPublishedGenres()
    {
        var artist = new Artist(Guid.NewGuid(), "Vrtni sastav", "vrtni-sastav");
        database.AddRange(artist,
            new Song(Guid.NewGuid(), artist.Id, "Jutro", "jutro", isPublished: true) { Genres = ["Rok", "Folk"] },
            new Song(Guid.NewGuid(), artist.Id, "Rijeka", "rijeka", isPublished: true) { Genres = ["rok", "Pop"] },
            new Song(Guid.NewGuid(), artist.Id, "Odjek", "odjek", isPublished: true),
            new Song(Guid.NewGuid(), artist.Id, "Privatna pjesma", "privatna") { Genres = ["Blues"] });
        await database.SaveChangesAsync();

        using var response = await client.GetAsync($"{Songs}/genres?pageSize=2");
        response.EnsureSuccessStatusCode();
        Assert.True(response.Headers.CacheControl!.NoStore);
        using var first = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(new[] { "Folk", "Pop" },
            first.RootElement.GetProperty("items").EnumerateArray().Select(item => item.GetString()));
        Assert.Equal(2, first.RootElement.GetProperty("nextPage").GetInt32());

        using var second = await ReadJsonAsync($"{Songs}/genres?page=2&pageSize=2");
        Assert.Equal("rok", Assert.Single(second.RootElement.GetProperty("items").EnumerateArray()).GetString()!.ToLowerInvariant());
        Assert.Equal(JsonValueKind.Null, second.RootElement.GetProperty("nextPage").ValueKind);

        using var invalid = await ReadJsonAsync($"{Songs}/genres?pageSize=0", HttpStatusCode.BadRequest);
        Assert.NotEmpty(invalid.RootElement.GetProperty("errors").GetProperty("pageSize").EnumerateArray());
    }

    [Fact]
    public async Task ArrangementsRequireAPublishedSongAndClearedRevision()
    {
        var artist = new Artist(Guid.NewGuid(), "Tiha obala", "tiha-obala");
        var publicSong = new Song(Guid.NewGuid(), artist.Id, "Zora", "zora", isPublished: true);
        var metadataOnly = new Song(Guid.NewGuid(), artist.Id, "Odsjaj", "odsjaj", isPublished: true);
        var privateSong = new Song(Guid.NewGuid(), artist.Id, "Skrivena pjesma", "skrivena");
        var first = new Arrangement(new Guid("00000000-0000-0000-0000-000000000002"), publicSong.Id);
        var second = new Arrangement(new Guid("00000000-0000-0000-0000-000000000003"), publicSong.Id);
        var later = new Arrangement(new Guid("00000000-0000-0000-0000-000000000001"), publicSong.Id, displayOrder: 1);
        var draftOnly = new Arrangement(Guid.NewGuid(), metadataOnly.Id);
        var uncleared = new Arrangement(Guid.NewGuid(), publicSong.Id);
        var hiddenParent = new Arrangement(Guid.NewGuid(), privateSong.Id);
        var publicRevision = new ArrangementRevision(Guid.NewGuid(), first.Id, "C", "[C]Jutro se budi", true, true);
        database.AddRange(artist, publicSong, metadataOnly, privateSong, later, second, first, draftOnly, uncleared,
            hiddenParent, publicRevision,
            new ArrangementRevision(Guid.NewGuid(), first.Id, "D", "[D]Privatna izmjena", false, true),
            new ArrangementRevision(Guid.NewGuid(), second.Id, "G", "[G]More sja", true, true),
            new ArrangementRevision(Guid.NewGuid(), later.Id, "C", "[C]Barka plovi", true, true),
            new ArrangementRevision(Guid.NewGuid(), draftOnly.Id, "A", "[A]Nacrt"),
            new ArrangementRevision(Guid.NewGuid(), uncleared.Id, "A", "[A]Bez dozvole", true, false),
            new ArrangementRevision(Guid.NewGuid(), hiddenParent.Id, "A", "[A]Skrivena pjesma", true, true));
        await database.SaveChangesAsync();

        using var song = await ReadJsonAsync($"{Songs}/{publicSong.Id}");
        Assert.Equal(publicSong.Id, song.RootElement.GetProperty("id").GetGuid());

        using var arrangements = await ReadJsonAsync($"{Songs}/{publicSong.Id}/arrangements");
        Assert.Equal(new[] { first.Id, second.Id, later.Id },
            arrangements.RootElement.EnumerateArray().Select(item => item.GetProperty("id").GetGuid()));

        using var detail = await ReadJsonAsync($"/api/v1/arrangements/{first.Id}");
        Assert.Equal(publicSong.Id, detail.RootElement.GetProperty("songId").GetGuid());
        Assert.Equal(publicRevision.Id, detail.RootElement.GetProperty("revisionId").GetGuid());
        Assert.Equal(publicRevision.OriginalKey, detail.RootElement.GetProperty("originalKey").GetString());
        Assert.Equal(publicRevision.ChordPro, detail.RootElement.GetProperty("chordPro").GetString());

        using var absent = await ReadJsonAsync($"{Songs}/{metadataOnly.Id}/arrangements");
        Assert.Empty(absent.RootElement.EnumerateArray());

        using var artistSongs = await ReadJsonAsync($"/api/v1/artists/{artist.Id}/songs");
        var listedSongs = artistSongs.RootElement.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(new[] { metadataOnly.Id, publicSong.Id }, listedSongs.Select(item => item.GetProperty("id").GetGuid()));
        Assert.Equal(JsonValueKind.Null, listedSongs[0].GetProperty("originalKey").ValueKind);
        Assert.Equal(publicRevision.OriginalKey, listedSongs[1].GetProperty("originalKey").GetString());

        foreach (var path in new[] { $"{Songs}/{privateSong.Id}", $"{Songs}/{privateSong.Id}/arrangements",
                     $"{Songs}/{Guid.Empty}", $"/api/v1/arrangements/{draftOnly.Id}",
                     $"/api/v1/arrangements/{uncleared.Id}", $"/api/v1/arrangements/{hiddenParent.Id}" })
        {
            using var problem = await ReadJsonAsync(path, HttpStatusCode.NotFound);
            Assert.Equal(404, problem.RootElement.GetProperty("status").GetInt32());
        }
    }

    [Fact]
    public async Task ArtistEndpointsExposePublishedMetadataAndFilterPrivateSongs()
    {
        const string artistsPath = "/api/v1/artists";
        var publicArtist = new Artist(Guid.NewGuid(), "Jutarnji odsjaj", "jutarnji-odsjaj");
        var otherArtist = new Artist(Guid.NewGuid(), "Svjetla grada", "svjetla-grada");
        var privateArtist = new Artist(Guid.NewGuid(), "Skriveno more", "skriveno-more");
        var metadataOnly = new Song(Guid.NewGuid(), publicArtist.Id, "Odjek", "odjek", isPublished: true);
        database.AddRange(otherArtist, publicArtist, privateArtist, metadataOnly,
            new Song(Guid.NewGuid(), publicArtist.Id, "Privatna pjesma", "privatna"),
            new Song(Guid.NewGuid(), otherArtist.Id, "U gradu", "u-gradu", isPublished: true),
            new Song(Guid.NewGuid(), privateArtist.Id, "Tajna", "tajna"));
        await database.SaveChangesAsync();

        using var page = await ReadJsonAsync($"{artistsPath}?pageSize=1");
        Assert.Equal(2, page.RootElement.GetProperty("nextPage").GetInt32());
        var artist = Assert.Single(page.RootElement.GetProperty("items").EnumerateArray());
        Assert.Equal(publicArtist.Id, artist.GetProperty("id").GetGuid());
        Assert.Equal(publicArtist.Slug, artist.GetProperty("slug").GetString());
        Assert.Equal(1, artist.GetProperty("songCount").GetInt32());

        using var detail = await ReadJsonAsync($"{artistsPath}/{publicArtist.Id}");
        Assert.Equal(publicArtist.Name, detail.RootElement.GetProperty("name").GetString());

        using var bySlug = await ReadJsonAsync($"{artistsPath}/by-slug/{publicArtist.Slug}");
        Assert.Equal(publicArtist.Id, bySlug.RootElement.GetProperty("id").GetGuid());
        using var filtered = await ReadJsonAsync($"{artistsPath}?name=SVJETLA&pageSize=1");
        Assert.Equal(otherArtist.Id, Assert.Single(filtered.RootElement.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());
        Assert.Equal(JsonValueKind.Null, filtered.RootElement.GetProperty("nextPage").ValueKind);

        using var songs = await ReadJsonAsync($"{artistsPath}/{publicArtist.Id}/songs");
        var song = Assert.Single(songs.RootElement.GetProperty("items").EnumerateArray());
        Assert.Equal(metadataOnly.Id, song.GetProperty("id").GetGuid());

        using var hidden = await ReadJsonAsync($"{artistsPath}/{privateArtist.Id}", HttpStatusCode.NotFound);
        using var hiddenSongs = await ReadJsonAsync($"{artistsPath}/{privateArtist.Id}/songs", HttpStatusCode.NotFound);
        using var hiddenBySlug = await ReadJsonAsync($"{artistsPath}/by-slug/{privateArtist.Slug}", HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task CanonicalSongReadsFollowChangesToPublicChordRevisions()
    {
        const string path = "/akordi/tiha-obala/novi-dan";
        const string chords = "/api/v1/songs/by-slug/tiha-obala/novi-dan/chords";
        var artist = new Artist(Guid.NewGuid(), "Tiha obala", "tiha-obala");
        var song = new Song(Guid.NewGuid(), artist.Id, "Novi dan", "novi-dan", isPublished: true);
        var arrangement = new Arrangement(Guid.NewGuid(), song.Id);
        var original = new ArrangementRevision(Guid.NewGuid(), arrangement.Id, "G", "[G]Iznad mirne obale");
        var updated = new ArrangementRevision(Guid.NewGuid(), arrangement.Id, "Am", "[Am]Uz novu obalu");
        var uncleared = new Arrangement(Guid.NewGuid(), song.Id, displayOrder: -1);
        database.AddRange(artist, song, arrangement, original, updated, uncleared,
            new ArrangementRevision(Guid.NewGuid(), uncleared.Id, "C", "[C]Nacrt bez dozvole", true, false));
        await database.SaveChangesAsync();

        foreach (var url in new[] { path, chords })
        {
            using var missing = await client.GetAsync(url);
            Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
            Assert.True(missing.Headers.CacheControl?.NoStore);
        }

        await SetRevisionAsync(original.Id, published: true);
        using var first = await ReadJsonAsync(chords);
        Assert.Equal(original.ChordPro, first.RootElement.GetProperty("chordPro").GetString());
        using var head = await client.SendAsync(new HttpRequestMessage(HttpMethod.Head, path));
        Assert.Equal(HttpStatusCode.OK, head.StatusCode);
        Assert.Equal("/_chord-page", Assert.Single(head.Headers.GetValues("X-Accel-Redirect")));
        Assert.True(head.Headers.CacheControl?.NoStore);
        using var sitemap = await client.GetAsync("/sitemap-akordi.xml");
        Assert.Equal("application/xml", sitemap.Content.Headers.ContentType?.MediaType);
        Assert.True(sitemap.Headers.CacheControl?.NoStore);
        Assert.Contains(path, await sitemap.Content.ReadAsStringAsync());

        await SetRevisionAsync(original.Id, published: false);
        await SetRevisionAsync(updated.Id, published: true);
        using var latest = await ReadJsonAsync(chords);
        Assert.Equal(updated.ChordPro, latest.RootElement.GetProperty("chordPro").GetString());
        Assert.Equal(updated.OriginalKey, latest.RootElement.GetProperty("originalKey").GetString());

        await database.Set<Song>().Where(row => row.Id == song.Id)
            .ExecuteUpdateAsync(setters => setters.SetProperty(row => row.IsPublished, false));
        using var withdrawn = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.NotFound, withdrawn.StatusCode);
        using var withdrawnChords = await client.GetAsync(chords);
        Assert.Equal(HttpStatusCode.NotFound, withdrawnChords.StatusCode);
        Assert.DoesNotContain(path, await client.GetStringAsync("/sitemap-akordi.xml"));

        Task<int> SetRevisionAsync(Guid id, bool published) => database.Set<ArrangementRevision>().Where(row => row.Id == id)
            .ExecuteUpdateAsync(setters => setters.SetProperty(row => row.IsPublished, published)
                .SetProperty(row => row.IsClearedForPublication, published));
    }

    [Fact]
    public async Task OpenApiKeepsThePublicOperationNamesAndPaths()
    {
        using var openApi = await ReadJsonAsync("/openapi/v1.json");
        var operations = openApi.RootElement.GetProperty("paths").EnumerateObject()
            .Where(path => path.Name.StartsWith("/api/v1/", StringComparison.Ordinal) && path.Value.TryGetProperty("get", out _))
            .ToDictionary(path => path.Name.TrimEnd('/'), path => path.Value.GetProperty("get")
                .GetProperty("operationId").GetString());

        Assert.Equal("ListSongs", operations[Songs]);
        Assert.Equal("GetSong", operations[$"{Songs}/{{id}}"]);
        Assert.Equal("ListSongArrangements", operations[$"{Songs}/{{id}}/arrangements"]);
        Assert.Equal("GetSongChords", operations[$"{Songs}/by-slug/{{artistSlug}}/{{songSlug}}/chords"]);
        Assert.Equal("GetArrangement", operations["/api/v1/arrangements/{id}"]);
        Assert.Equal("ListArtists", operations["/api/v1/artists"]);
        Assert.Equal("GetArtist", operations["/api/v1/artists/{id}"]);
        Assert.Equal("GetArtistBySlug", operations["/api/v1/artists/by-slug/{slug}"]);
        Assert.Equal("ListArtistSongs", operations["/api/v1/artists/{id}/songs"]);
        Assert.Equal("SearchCatalog", operations["/api/v1/search"]);
        Assert.Equal("GetMe", operations["/api/v1/users/me"]);
    }

    [Fact]
    public async Task LivenessRemainsHealthyWhenDatabaseAccessFails()
    {
        foreach (var path in new[] { "/health", "/health/live", "/health/ready" })
        {
            using var healthy = await client.GetAsync(path);
            Assert.Equal(HttpStatusCode.OK, healthy.StatusCode);
        }

        var invalidConnection = new NpgsqlConnectionStringBuilder(postgres.ConnectionString)
        {
            Username = "missing_health_test_user",
            Timeout = 2
        };
        await using var unavailableApi = new CatalogApiFactory(invalidConnection.ConnectionString);
        using var unavailableClient = unavailableApi.CreateClient();
        using var liveness = await unavailableClient.GetAsync("/health/live");
        using var readiness = await unavailableClient.GetAsync("/health/ready");
        using var legacyHealth = await unavailableClient.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, liveness.StatusCode);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, readiness.StatusCode);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, legacyHealth.StatusCode);
    }

    private async Task<JsonDocument> ReadJsonAsync(string path, HttpStatusCode status = HttpStatusCode.OK)
    {
        using var response = await client.GetAsync(path);
        Assert.Equal(status, response.StatusCode);
        await using var body = await response.Content.ReadAsStreamAsync();
        return await JsonDocument.ParseAsync(body);
    }
}
