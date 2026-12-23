using DinaricChords.Catalog.Application;
using DinaricChords.Catalog.Domain;
using Microsoft.EntityFrameworkCore;

namespace DinaricChords.Infrastructure.Persistence;

internal sealed class CatalogQueries(DinaricChordsDbContext db) : ICatalogQueries
{
    private IQueryable<Song> PublishedSongs() => db.Songs.AsNoTracking().Where(song => song.IsPublished);

    private IQueryable<SongSummary> PublicSongs(IQueryable<Song> songs, IQueryable<Artist>? artists = null) =>
        from song in songs
        join artist in artists ?? db.Artists.AsNoTracking() on song.ArtistId equals artist.Id
        orderby artist.Slug, song.Slug
        select new SongSummary(song.Id, artist.Slug, song.Slug, song.Title, artist.Name, song.Genres);

    private IQueryable<ArtistSummary> PublicArtists(IQueryable<Artist> artists) =>
        from artist in artists
        let songCount = db.Songs.Count(song => song.ArtistId == artist.Id && song.IsPublished)
        where songCount > 0
        orderby artist.Slug
        select new ArtistSummary(artist.Id, artist.Slug, artist.Name, songCount);

    public Task<SongPage> ListAsync(
        int page, int pageSize, string? artist, ArtistInitial? initial, string? genre, bool exactGenre,
        CancellationToken cancellationToken)
    {
        var artists = ArtistsMatchingName(artist);

        if (initial is not null)
        {
            var (latin, cyrillic, excludedLatin) = initial;
            artists = artists.Where(row =>
                (row.Name.ToLower().StartsWith(latin)
                    || (cyrillic != "-" && row.Name.ToLower().StartsWith(cyrillic)))
                && (excludedLatin == "" || !row.Name.ToLower().StartsWith(excludedLatin)));
        }

        var songs = PublishedSongs();
        if (!string.IsNullOrEmpty(genre))
        {
            var term = genre.ToLowerInvariant();
            songs = exactGenre
                ? songs.Where(song => song.Genres.Any(label => label.ToLower() == term))
                : songs.Where(song => song.Genres.Any(label => label.ToLower().Contains(term)));
        }

        return ReadSongPageAsync(PublicSongs(songs, artists), page, pageSize, cancellationToken);
    }

    public async Task<SongGenrePage> ListGenresAsync(int page, int pageSize, CancellationToken cancellationToken)
    {
        var genres = PublishedSongs().SelectMany(song => song.Genres)
            .GroupBy(label => label.ToLower())
            .OrderBy(group => group.Key)
            .Select(group => group.Min()!);
        var (items, nextPage) = await ReadPageAsync(genres, page, pageSize, cancellationToken);
        return new SongGenrePage(items, nextPage);
    }

    public Task<SongSummary?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        PublicSongs(PublishedSongs().Where(song => song.Id == id)).SingleOrDefaultAsync(cancellationToken);

    public Task<bool> IsPublicAsync(Guid id, CancellationToken cancellationToken) =>
        db.Songs.AnyAsync(song => song.Id == id && song.IsPublished, cancellationToken);

    private IQueryable<Artist> ArtistsMatchingName(string? name)
    {
        var artists = db.Artists.AsNoTracking();
        return string.IsNullOrEmpty(name) ? artists : artists.Where(row =>
            DinaricChordsDbContext.NormalizeSearchText(name) != ""
            && DinaricChordsDbContext.NormalizeSearchText(row.Name).Contains(DinaricChordsDbContext.NormalizeSearchText(name)));
    }

    public async Task<ArtistPage> ListArtistsAsync(int page, int pageSize, string? name, CancellationToken cancellationToken)
    {
        var (items, nextPage) = await ReadPageAsync(PublicArtists(ArtistsMatchingName(name)), page, pageSize, cancellationToken);
        return new ArtistPage(items, nextPage);
    }

    public Task<ArtistSummary?> FindArtistAsync(Guid id, CancellationToken cancellationToken) =>
        PublicArtists(db.Artists.AsNoTracking().Where(artist => artist.Id == id)).SingleOrDefaultAsync(cancellationToken);

    public Task<ArtistSummary?> FindArtistBySlugAsync(string slug, CancellationToken cancellationToken) =>
        PublicArtists(db.Artists.AsNoTracking().Where(artist => artist.Slug == slug)).SingleOrDefaultAsync(cancellationToken);

    public async Task<ArtistSongPage?> ListArtistSongsAsync(Guid artistId, int page, int pageSize, CancellationToken cancellationToken)
    {
        var publishedSongs = PublishedSongs().Where(song => song.ArtistId == artistId);
        if (!await publishedSongs.AnyAsync(cancellationToken))
        {
            return null;
        }

        var revisions = ArrangementQueries.PublishedRevisions(db);
        var songs = from song in publishedSongs
                    join artist in db.Artists.AsNoTracking() on song.ArtistId equals artist.Id
                    orderby song.Slug
                    select new ArtistSongSummary(song.Id, artist.Slug, song.Slug, song.Title, artist.Name,
                        (from arrangement in db.Arrangements.AsNoTracking()
                         join revision in revisions on arrangement.Id equals revision.ArrangementId
                         where arrangement.SongId == song.Id
                         orderby arrangement.DisplayOrder, arrangement.Id
                         select revision.OriginalKey).FirstOrDefault(), song.Genres);
        var (items, nextPage) = await ReadPageAsync(songs, page, pageSize, cancellationToken);
        return new ArtistSongPage(items, nextPage);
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
