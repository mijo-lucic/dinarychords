using DinaricChords.Arrangements.Application;
using Microsoft.EntityFrameworkCore;

namespace DinaricChords.Infrastructure.Persistence;

internal sealed class ArrangementQueries(DinaricChordsDbContext db) : IArrangementQueries
{
    private IQueryable<PublicArrangement> PublicArrangements(Guid? songId = null, Guid? id = null) =>
        from arrangement in db.Arrangements.AsNoTracking()
        join revision in db.ArrangementRevisions.AsNoTracking() on arrangement.Id equals revision.ArrangementId
        join song in db.Songs.AsNoTracking() on arrangement.SongId equals song.Id
        where song.IsPublished && revision.IsPublished && revision.IsClearedForPublication
            && (songId == null || arrangement.SongId == songId)
            && (id == null || arrangement.Id == id)
        orderby arrangement.DisplayOrder, arrangement.Id
        select new PublicArrangement(arrangement.Id, arrangement.SongId, revision.Id, revision.OriginalKey, revision.ChordPro);

    public async Task<IReadOnlyList<PublicArrangement>> ListForSongAsync(Guid songId, CancellationToken cancellationToken) =>
        await PublicArrangements(songId: songId).ToListAsync(cancellationToken);

    public Task<PublicArrangement?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        PublicArrangements(id: id).SingleOrDefaultAsync(cancellationToken);
}
