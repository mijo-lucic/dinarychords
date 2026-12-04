using DinaricChords.Catalog.Application;
using Microsoft.EntityFrameworkCore;

namespace DinaricChords.Infrastructure.Persistence;

internal sealed class CatalogQueries(DinaricChordsDbContext db) : ICatalogQueries
{
    private IQueryable<SongSummary> PublicSongs(Guid? id = null, Guid? artistId = null) =>
        from song in db.Songs.AsNoTracking()
        join artist in db.Artists.AsNoTracking() on song.ArtistId equals artist.Id
        where song.IsPublished && (id == null || song.Id == id) && (artistId == null || song.ArtistId == artistId)
        orderby artist.Slug, song.Slug
        select new SongSummary(song.Id, artist.Slug, song.Slug, song.Title, artist.Name);

    private IQueryable<ArtistSummary> PublicArtists(Guid? id = null) =>
        from artist in db.Artists.AsNoTracking()
        where (id == null || artist.Id == id) && db.Songs.Any(song => song.ArtistId == artist.Id && song.IsPublished)
        orderby artist.Slug
        select new ArtistSummary(artist.Id, artist.Slug, artist.Name);

    public Task<SongPage> ListAsync(int page, int pageSize, CancellationToken cancellationToken) =>
        ReadSongPageAsync(PublicSongs(), page, pageSize, cancellationToken);

    public Task<SongSummary?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        PublicSongs(id).SingleOrDefaultAsync(cancellationToken);

    public Task<bool> IsPublicAsync(Guid id, CancellationToken cancellationToken) =>
        db.Songs.AnyAsync(song => song.Id == id && song.IsPublished, cancellationToken);

    public async Task<ArtistPage> ListArtistsAsync(int page, int pageSize, CancellationToken cancellationToken)
    {
        var (items, nextPage) = await ReadPageAsync(PublicArtists(), page, pageSize, cancellationToken);
        return new ArtistPage(items, nextPage);
    }

    public Task<ArtistSummary?> FindArtistAsync(Guid id, CancellationToken cancellationToken) =>
        PublicArtists(id).SingleOrDefaultAsync(cancellationToken);

    public async Task<SongPage?> ListArtistSongsAsync(Guid artistId, int page, int pageSize, CancellationToken cancellationToken)
    {
        if (!await PublicArtists(artistId).AnyAsync(cancellationToken))
        {
            return null;
        }

        return await ReadSongPageAsync(PublicSongs(artistId: artistId), page, pageSize, cancellationToken);
    }

    private static async Task<SongPage> ReadSongPageAsync(
        IQueryable<SongSummary> query, int page, int pageSize, CancellationToken cancellationToken)
    {
        var (items, nextPage) = await ReadPageAsync(query, page, pageSize, cancellationToken);
        return new SongPage(items, nextPage);
    }

    private static async Task<(List<T> Items, int? NextPage)> ReadPageAsync<T>(
        IQueryable<T> query, int page, int pageSize, CancellationToken cancellationToken)
    {
        var items = await query.Skip((page - 1) * pageSize).Take(pageSize + 1).ToListAsync(cancellationToken);
        if (items.Count <= pageSize)
        {
            return (items, null);
        }

        items.RemoveAt(pageSize);
        return (items, page + 1);
    }
}
