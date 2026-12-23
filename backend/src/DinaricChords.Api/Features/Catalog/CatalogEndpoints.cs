using DinaricChords.Catalog.Application;
using DinaricChords.Catalog.Domain;
using Microsoft.AspNetCore.Http.HttpResults;

namespace DinaricChords.Api.Features.Catalog;

internal static class CatalogEndpoints
{
    public static void MapCatalogEndpoints(this RouteGroupBuilder songs)
    {
        songs.MapGet("/", ListSongsAsync).WithName("ListSongs");
        songs.MapGet("/genres", ListSongGenresAsync).WithName("ListSongGenres")
            .WithSummary("List distinct genres from published songs");
        songs.MapGet("/{id:guid}", GetSongAsync).WithName("GetSong").ProducesProblem(404);
    }

    public static void MapArtistEndpoints(this RouteGroupBuilder artists)
    {
        artists.MapGet("/", ListArtistsAsync).WithName("ListArtists");
        artists.MapGet("/by-slug/{slug}", GetArtistBySlugAsync).WithName("GetArtistBySlug").ProducesProblem(404);
        artists.MapGet("/{id:guid}", GetArtistAsync).WithName("GetArtist").ProducesProblem(404);
        artists.MapGet("/{id:guid}/songs", ListArtistSongsAsync).WithName("ListArtistSongs").ProducesProblem(404);
    }

    private static async Task<Results<Ok<SongPage>, ValidationProblem>> ListSongsAsync(
        ICatalogQueries catalog, CancellationToken cancellationToken, int page = 1, int pageSize = 25,
        string? artist = null, string? initial = null, string? genre = null, bool exactGenre = false)
    {
        if (Paging.Validate(page, pageSize) is { } problem)
        {
            return problem;
        }

        var artistName = artist?.Trim();
        if (artistName is { Length: > 200 } || artistName?.Contains('\0') == true)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["artist"] = ["Enter a valid artist name of at most 200 characters."],
            });
        }

        var artistInitial = string.IsNullOrWhiteSpace(initial) ? null : ArtistInitial.Parse(initial);
        if (!string.IsNullOrWhiteSpace(initial) && artistInitial is null)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["initial"] = ["Select an initial from the Latin catalog alphabet."],
            });
        }

        var genreName = genre?.Trim();
        if (genreName is { Length: > SongGenres.MaxLength } || genreName?.Any(char.IsControl) == true)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["genre"] = [$"Enter a genre of at most {SongGenres.MaxLength} characters."]
            });
        }

        return TypedResults.Ok(await catalog.ListAsync(page, pageSize, artistName, artistInitial, genreName, exactGenre, cancellationToken));
    }

    private static async Task<Results<Ok<SongGenrePage>, ValidationProblem>> ListSongGenresAsync(
        ICatalogQueries catalog, HttpContext context, CancellationToken cancellationToken, int page = 1, int pageSize = 100)
    {
        context.Response.Headers.CacheControl = "no-store";
        if (Paging.Validate(page, pageSize) is { } problem) return problem;
        return TypedResults.Ok(await catalog.ListGenresAsync(page, pageSize, cancellationToken));
    }

    private static async Task<Results<Ok<ArtistPage>, ValidationProblem>> ListArtistsAsync(
        ICatalogQueries catalog, CancellationToken cancellationToken, int page = 1, int pageSize = 25, string? name = null)
    {
        if (Paging.Validate(page, pageSize) is { } problem)
        {
            return problem;
        }

        var artistName = name?.Trim();
        if (artistName is { Length: > 200 } || artistName?.Contains('\0') == true)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["name"] = ["Enter a valid artist name of at most 200 characters."],
            });
        }

        return TypedResults.Ok(await catalog.ListArtistsAsync(page, pageSize, artistName, cancellationToken));
    }

    private static async Task<Results<Ok<ArtistSongPage>, NotFound, ValidationProblem>> ListArtistSongsAsync(
        Guid id, ICatalogQueries catalog, CancellationToken cancellationToken, int page = 1, int pageSize = 25)
    {
        if (Paging.Validate(page, pageSize) is { } problem)
        {
            return problem;
        }

        return await catalog.ListArtistSongsAsync(id, page, pageSize, cancellationToken) is { } songs
            ? TypedResults.Ok(songs)
            : TypedResults.NotFound();
    }

    private static async Task<Results<Ok<SongSummary>, NotFound>> GetSongAsync(
        Guid id, ICatalogQueries catalog, CancellationToken cancellationToken) =>
        await catalog.FindAsync(id, cancellationToken) is { } song
            ? TypedResults.Ok(song)
            : TypedResults.NotFound();

    private static async Task<Results<Ok<ArtistSummary>, NotFound>> GetArtistAsync(
        Guid id, ICatalogQueries catalog, CancellationToken cancellationToken) =>
        await catalog.FindArtistAsync(id, cancellationToken) is { } artist
            ? TypedResults.Ok(artist)
            : TypedResults.NotFound();

    private static async Task<Results<Ok<ArtistSummary>, NotFound>> GetArtistBySlugAsync(
        string slug, ICatalogQueries catalog, CancellationToken cancellationToken) =>
        await catalog.FindArtistBySlugAsync(slug, cancellationToken) is { } artist
            ? TypedResults.Ok(artist)
            : TypedResults.NotFound();
}
