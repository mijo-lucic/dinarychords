namespace DinaricChords.Search.Application;

public sealed record SearchHit(string Kind, Guid Id, Guid ArtistId, string Title, string Artist,
    string ArtistSlug, string? SongSlug, bool HasPublicArrangement);

public sealed record SearchPage(IReadOnlyList<SearchHit> Items, int? NextPage);

public interface ISearchQueries
{
    Task<SearchPage> FindAsync(string query, int page, int pageSize, CancellationToken cancellationToken);
}
