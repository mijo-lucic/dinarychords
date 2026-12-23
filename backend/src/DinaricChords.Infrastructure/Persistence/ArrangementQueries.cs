using DinaricChords.Arrangements.Application;
using DinaricChords.Arrangements.Domain;
using DinaricChords.Catalog.Domain;
using Microsoft.EntityFrameworkCore;

namespace DinaricChords.Infrastructure.Persistence;

internal sealed class ArrangementQueries(DinaricChordsDbContext db) : IArrangementQueries
{
    internal static IQueryable<ArrangementRevision> PublishedRevisions(DinaricChordsDbContext db) =>
        db.ArrangementRevisions.AsNoTracking().Where(revision => revision.IsPublished && revision.IsClearedForPublication);

    private IQueryable<PublicArrangement> PublicArrangements(Guid? songId = null, Guid? id = null) =>
        from arrangement in db.Arrangements.AsNoTracking()
        join revision in PublishedRevisions(db) on arrangement.Id equals revision.ArrangementId
        join song in db.Songs.AsNoTracking() on arrangement.SongId equals song.Id
        where song.IsPublished
            && (songId == null || arrangement.SongId == songId)
            && (id == null || arrangement.Id == id)
        orderby arrangement.DisplayOrder, arrangement.Id
        select new PublicArrangement(arrangement.Id, arrangement.SongId, revision.Id, revision.OriginalKey, revision.ChordPro);

    public async Task<IReadOnlyList<PublicArrangement>> ListForSongAsync(Guid songId, CancellationToken cancellationToken) =>
        await PublicArrangements(songId: songId).ToListAsync(cancellationToken);

    public Task<PublicArrangement?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        PublicArrangements(id: id).SingleOrDefaultAsync(cancellationToken);

    private IQueryable<ChordCandidate> PublicChords() =>
        from arrangement in db.Arrangements.AsNoTracking()
        join revision in PublishedRevisions(db) on arrangement.Id equals revision.ArrangementId
        join song in db.Songs.AsNoTracking() on arrangement.SongId equals song.Id
        join artist in db.Artists.AsNoTracking() on song.ArtistId equals artist.Id
        where song.IsPublished
        select new ChordCandidate { Arrangement = arrangement, Revision = revision, Song = song, Artist = artist };

    private IQueryable<ChordCandidate> PublicChords(string artistSlug, string songSlug) =>
        PublicChords().Where(chord => chord.Artist.Slug == artistSlug && chord.Song.Slug == songSlug);

    public Task<PublicSongChords?> FindSongChordsAsync(string artistSlug, string songSlug, CancellationToken cancellationToken) =>
        PublicChords(artistSlug, songSlug)
            .OrderBy(chord => chord.Arrangement.DisplayOrder).ThenBy(chord => chord.Arrangement.Id)
            .Select(chord => new PublicSongChords(chord.Artist.Slug, chord.Song.Slug, chord.Song.Title, chord.Artist.Name,
                chord.Revision.OriginalKey, chord.Revision.ChordPro, chord.Song.Genres))
            .FirstOrDefaultAsync(cancellationToken);

    public Task<bool> HasSongChordsAsync(string artistSlug, string songSlug, CancellationToken cancellationToken) =>
        PublicChords(artistSlug, songSlug).AnyAsync(cancellationToken);

    public async Task<IReadOnlyList<PublicChordPath>> ListSongChordPathsAsync(CancellationToken cancellationToken) =>
        await PublicChords().Select(chord => new { ArtistSlug = chord.Artist.Slug, SongSlug = chord.Song.Slug })
            .Distinct().OrderBy(path => path.ArtistSlug).ThenBy(path => path.SongSlug)
            .Select(path => new PublicChordPath(path.ArtistSlug, path.SongSlug)).ToListAsync(cancellationToken);

    private sealed class ChordCandidate
    {
        public required Arrangement Arrangement { get; init; }
        public required ArrangementRevision Revision { get; init; }
        public required Song Song { get; init; }
        public required Artist Artist { get; init; }
    }
}
