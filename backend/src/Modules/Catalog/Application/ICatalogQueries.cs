namespace DinaricChords.Catalog.Application;

public sealed record SongSummary(Guid Id, string ArtistSlug, string SongSlug, string Title, string Artist, string[] Genres);
public sealed record SongPage(IReadOnlyList<SongSummary> Items, int? NextPage);
public sealed record SongGenrePage(IReadOnlyList<string> Items, int? NextPage);
public sealed record ArtistSummary(Guid Id, string Slug, string Name, int SongCount);
public sealed record ArtistPage(IReadOnlyList<ArtistSummary> Items, int? NextPage);
public sealed record ArtistSongSummary(Guid Id, string ArtistSlug, string SongSlug, string Title, string Artist, string? OriginalKey, string[] Genres);
public sealed record ArtistSongPage(IReadOnlyList<ArtistSongSummary> Items, int? NextPage);

public interface ICatalogQueries
{
    Task<SongPage> ListAsync(int page, int pageSize, string? artist, ArtistInitial? initial, string? genre, bool exactGenre,
        CancellationToken cancellationToken);
    Task<SongGenrePage> ListGenresAsync(int page, int pageSize, CancellationToken cancellationToken);
    Task<SongSummary?> FindAsync(Guid id, CancellationToken cancellationToken);
    Task<bool> IsPublicAsync(Guid id, CancellationToken cancellationToken);
    Task<ArtistPage> ListArtistsAsync(int page, int pageSize, string? name, CancellationToken cancellationToken);
    Task<ArtistSummary?> FindArtistAsync(Guid id, CancellationToken cancellationToken);
    Task<ArtistSummary?> FindArtistBySlugAsync(string slug, CancellationToken cancellationToken);
    Task<ArtistSongPage?> ListArtistSongsAsync(Guid artistId, int page, int pageSize, CancellationToken cancellationToken);
}
