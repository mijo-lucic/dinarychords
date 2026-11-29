namespace DinaricChords.Arrangements.Application;

public sealed record PublicArrangement(Guid Id, Guid SongId, Guid RevisionId, string OriginalKey, string ChordPro);

public interface IArrangementQueries
{
    Task<IReadOnlyList<PublicArrangement>> ListForSongAsync(Guid songId, CancellationToken cancellationToken);
    Task<PublicArrangement?> FindAsync(Guid id, CancellationToken cancellationToken);
}
