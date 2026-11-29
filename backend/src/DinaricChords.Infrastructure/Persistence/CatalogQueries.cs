using DinaricChords.Catalog.Application;
using Microsoft.EntityFrameworkCore;

namespace DinaricChords.Infrastructure.Persistence;

internal sealed class CatalogQueries(DinaricChordsDbContext db) : ICatalogQueries
{
    private IQueryable<SongSummary> PublicSongs(Guid? id = null) =>
        from song in db.Songs.AsNoTracking()
        join artist in db.Artists.AsNoTracking() on song.ArtistId equals artist.Id
        where song.IsPublished && (id == null || song.Id == id)
        orderby artist.Slug, song.Slug
        select new SongSummary(song.Id, artist.Slug, song.Slug, song.Title, artist.Name);

    public async Task<SongPage> ListAsync(int page, int pageSize, CancellationToken cancellationToken)
    {
        var songs = await PublicSongs()
            .Skip((page - 1) * pageSize).Take(pageSize + 1).ToListAsync(cancellationToken);
        var hasNextPage = songs.Count > pageSize;
        if (hasNextPage)
        {
            songs.RemoveAt(pageSize);
        }

        return new SongPage(songs, hasNextPage ? page + 1 : null);
    }

    public Task<SongSummary?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        PublicSongs(id).SingleOrDefaultAsync(cancellationToken);

    public Task<bool> IsPublicAsync(Guid id, CancellationToken cancellationToken) =>
        db.Songs.AnyAsync(song => song.Id == id && song.IsPublished, cancellationToken);
}
