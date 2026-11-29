namespace DinaricChords.Catalog.Application;

public sealed record SongSummary(Guid Id, string ArtistSlug, string SongSlug, string Title, string Artist);
public sealed record SongPage(IReadOnlyList<SongSummary> Items, int? NextPage);

public interface ICatalogQueries
{
    Task<SongPage> ListAsync(int page, int pageSize, CancellationToken cancellationToken);
    Task<SongSummary?> FindAsync(Guid id, CancellationToken cancellationToken);
    Task<bool> IsPublicAsync(Guid id, CancellationToken cancellationToken);
}
