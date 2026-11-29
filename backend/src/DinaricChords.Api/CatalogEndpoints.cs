using DinaricChords.Arrangements.Application;
using DinaricChords.Catalog.Application;
using Microsoft.AspNetCore.Http.HttpResults;

namespace DinaricChords.Api;

internal static class CatalogEndpoints
{
    public static void MapCatalogEndpoints(this IEndpointRouteBuilder routes)
    {
        var songs = routes.MapGroup("/api/v1/songs").WithTags("Catalog");
        songs.MapGet("/", ListSongsAsync).WithName("ListSongs");
        songs.MapGet("/{id:guid}", GetSongAsync).WithName("GetSong").ProducesProblem(404);
        songs.MapGet("/{id:guid}/arrangements", ListSongArrangementsAsync)
            .WithTags("Arrangements").WithName("ListSongArrangements").ProducesProblem(404);

        routes.MapGet("/api/v1/arrangements/{id:guid}", GetArrangementAsync)
            .WithTags("Arrangements").WithName("GetArrangement").ProducesProblem(404);
    }

    private static async Task<Results<Ok<SongPage>, ValidationProblem>> ListSongsAsync(
        ICatalogQueries catalog, CancellationToken cancellationToken, int page = 1, int pageSize = 25)
    {
        if (pageSize is < 1 or > 100)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["pageSize"] = ["Page size must be between 1 and 100."]
            });
        }

        if (page < 1 || page > (int.MaxValue - 1) / pageSize)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["page"] = ["Page number is outside the supported range."]
            });
        }

        return TypedResults.Ok(await catalog.ListAsync(page, pageSize, cancellationToken));
    }

    private static async Task<Results<Ok<SongSummary>, NotFound>> GetSongAsync(
        Guid id, ICatalogQueries catalog, CancellationToken cancellationToken) =>
        await catalog.FindAsync(id, cancellationToken) is { } song
            ? TypedResults.Ok(song)
            : TypedResults.NotFound();

    private static async Task<Results<Ok<IReadOnlyList<PublicArrangement>>, NotFound>> ListSongArrangementsAsync(
        Guid id, ICatalogQueries catalog, IArrangementQueries arrangements, CancellationToken cancellationToken)
    {
        if (!await catalog.IsPublicAsync(id, cancellationToken))
        {
            return TypedResults.NotFound();
        }

        return TypedResults.Ok(await arrangements.ListForSongAsync(id, cancellationToken));
    }

    private static async Task<Results<Ok<PublicArrangement>, NotFound>> GetArrangementAsync(
        Guid id, IArrangementQueries arrangements, CancellationToken cancellationToken) =>
        await arrangements.FindAsync(id, cancellationToken) is { } arrangement
            ? TypedResults.Ok(arrangement)
            : TypedResults.NotFound();
}
