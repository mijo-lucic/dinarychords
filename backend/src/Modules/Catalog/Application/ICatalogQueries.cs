namespace DinaricChords.Catalog.Application;

public sealed record SongSummary(Guid Id, string ArtistSlug, string SongSlug, string Title, string Artist);
public sealed record SongPage(IReadOnlyList<SongSummary> Items, int? NextPage);
public sealed record ArtistSummary(Guid Id, string Slug, string Name);
public sealed record ArtistPage(IReadOnlyList<ArtistSummary> Items, int? NextPage);

public interface ICatalogQueries
{
    Task<SongPage> ListAsync(int page, int pageSize, string? artist, ArtistInitial? initial, CancellationToken cancellationToken);
    Task<SongSummary?> FindAsync(Guid id, CancellationToken cancellationToken);
    Task<bool> IsPublicAsync(Guid id, CancellationToken cancellationToken);
    Task<ArtistPage> ListArtistsAsync(int page, int pageSize, CancellationToken cancellationToken);
    Task<ArtistSummary?> FindArtistAsync(Guid id, CancellationToken cancellationToken);
    Task<SongPage?> ListArtistSongsAsync(Guid artistId, int page, int pageSize, CancellationToken cancellationToken);
}
