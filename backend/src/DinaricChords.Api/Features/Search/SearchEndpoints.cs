using DinaricChords.Api.Features.Catalog;
using DinaricChords.Search.Application;
using Microsoft.AspNetCore.Http.HttpResults;

namespace DinaricChords.Api.Features.Search;

internal static class SearchEndpoints
{
    public static void MapSearchEndpoints(this RouteGroupBuilder search) =>
        search.MapGet("/", FindAsync).WithName("SearchCatalog")
            .WithSummary("Find published song metadata and artists");

    private static async Task<Results<Ok<SearchPage>, ValidationProblem>> FindAsync(ISearchQueries search,
        CancellationToken cancellationToken, string q = "", int page = 1, int pageSize = 25)
    {
        var query = q.Trim();
        if (query.Length is 0 or > 120 || query.Contains('\0'))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["q"] = ["Enter a search query between 1 and 120 characters."]
            });
        }

        if (Paging.Validate(page, pageSize) is { } problem)
        {
            return problem;
        }

        return TypedResults.Ok(await search.FindAsync(query, page, pageSize, cancellationToken));
    }
}
