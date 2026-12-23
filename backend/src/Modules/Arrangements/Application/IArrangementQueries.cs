namespace DinaricChords.Arrangements.Application;

public sealed record PublicArrangement(Guid Id, Guid SongId, Guid RevisionId, string OriginalKey, string ChordPro);
public sealed record PublicSongChords(string ArtistSlug, string SongSlug, string Title, string Artist, string OriginalKey,
    string ChordPro, string[] Genres);
public sealed record PublicChordPath(string ArtistSlug, string SongSlug);

public interface IArrangementQueries
{
    Task<IReadOnlyList<PublicArrangement>> ListForSongAsync(Guid songId, CancellationToken cancellationToken);
    Task<PublicArrangement?> FindAsync(Guid id, CancellationToken cancellationToken);
    Task<PublicSongChords?> FindSongChordsAsync(string artistSlug, string songSlug, CancellationToken cancellationToken);
    Task<bool> HasSongChordsAsync(string artistSlug, string songSlug, CancellationToken cancellationToken);
    Task<IReadOnlyList<PublicChordPath>> ListSongChordPathsAsync(CancellationToken cancellationToken);
}
