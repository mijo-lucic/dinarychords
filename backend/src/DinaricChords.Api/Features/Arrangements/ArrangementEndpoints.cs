using DinaricChords.Arrangements.Application;
using DinaricChords.Catalog.Application;
using Microsoft.AspNetCore.Http.HttpResults;

namespace DinaricChords.Api.Features.Arrangements;

internal static class ArrangementEndpoints
{
    public static void MapSongArrangementsEndpoint(this RouteGroupBuilder songs)
    {
        songs.MapGet("/{id:guid}/arrangements", ListSongArrangementsAsync)
            .WithTags("Arrangements").WithName("ListSongArrangements").ProducesProblem(404);
        songs.MapGet("/by-slug/{artistSlug}/{songSlug}/chords", GetSongChordsAsync)
            .WithTags("Arrangements").WithName("GetSongChords").ProducesProblem(404);
    }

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

    private static async Task<Results<Ok<PublicSongChords>, NotFound>> GetSongChordsAsync(
        string artistSlug, string songSlug, HttpContext context, IArrangementQueries arrangements, CancellationToken cancellationToken)
    {
        context.Response.Headers.CacheControl = "no-store";
        return await arrangements.FindSongChordsAsync(artistSlug, songSlug, cancellationToken) is { } chords
            ? TypedResults.Ok(chords)
            : TypedResults.NotFound();
    }
}
