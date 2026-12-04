using DinaricChords.Catalog.Application;
using Microsoft.AspNetCore.Http.HttpResults;

namespace DinaricChords.Api.Features.Catalog;

internal static class CatalogEndpoints
{
    public static void MapCatalogEndpoints(this RouteGroupBuilder songs)
    {
        songs.MapGet("/", ListSongsAsync).WithName("ListSongs");
        songs.MapGet("/{id:guid}", GetSongAsync).WithName("GetSong").ProducesProblem(404);
    }

    public static void MapArtistEndpoints(this RouteGroupBuilder artists)
    {
        artists.MapGet("/", ListArtistsAsync).WithName("ListArtists");
        artists.MapGet("/{id:guid}", GetArtistAsync).WithName("GetArtist").ProducesProblem(404);
        artists.MapGet("/{id:guid}/songs", ListArtistSongsAsync).WithName("ListArtistSongs").ProducesProblem(404);
    }

    private static async Task<Results<Ok<SongPage>, ValidationProblem>> ListSongsAsync(
        ICatalogQueries catalog, CancellationToken cancellationToken, int page = 1, int pageSize = 25)
    {
        if (Paging.Validate(page, pageSize) is { } problem)
        {
            return problem;
        }

        return TypedResults.Ok(await catalog.ListAsync(page, pageSize, cancellationToken));
    }

    private static async Task<Results<Ok<ArtistPage>, ValidationProblem>> ListArtistsAsync(
        ICatalogQueries catalog, CancellationToken cancellationToken, int page = 1, int pageSize = 25)
    {
        if (Paging.Validate(page, pageSize) is { } problem)
        {
            return problem;
        }

        return TypedResults.Ok(await catalog.ListArtistsAsync(page, pageSize, cancellationToken));
    }

    private static async Task<Results<Ok<SongPage>, NotFound, ValidationProblem>> ListArtistSongsAsync(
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
}
