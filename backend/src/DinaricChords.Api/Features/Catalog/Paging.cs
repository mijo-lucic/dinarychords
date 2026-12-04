using Microsoft.AspNetCore.Http.HttpResults;

namespace DinaricChords.Api.Features.Catalog;

internal static class Paging
{
    public static ValidationProblem? Validate(int page, int pageSize)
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

        return null;
    }
}
