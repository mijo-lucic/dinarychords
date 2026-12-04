using DinaricChords.Arrangements.Application;
using DinaricChords.Catalog.Application;
using Microsoft.AspNetCore.Http.HttpResults;

namespace DinaricChords.Api.Features.Arrangements;

internal static class ArrangementEndpoints
{
    public static void MapSongArrangementsEndpoint(this RouteGroupBuilder songs) =>
        songs.MapGet("/{id:guid}/arrangements", ListSongArrangementsAsync)
            .WithTags("Arrangements").WithName("ListSongArrangements").ProducesProblem(404);

    public static void MapArrangementEndpoints(this RouteGroupBuilder arrangements) =>
        arrangements.MapGet("/{id:guid}", GetArrangementAsync)
            .WithName("GetArrangement").ProducesProblem(404);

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
