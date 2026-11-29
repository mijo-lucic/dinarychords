namespace DinaricChords.Arrangements.Domain;

public sealed class ArrangementRevision(
    Guid id,
    Guid arrangementId,
    string originalKey,
    string chordPro,
    bool isPublished = false,
    bool isClearedForPublication = false)
{
    public Guid Id { get; private set; } = id;
    public Guid ArrangementId { get; private set; } = arrangementId;
    public string OriginalKey { get; private set; } = originalKey;
    public string ChordPro { get; private set; } = chordPro;
    public bool IsPublished { get; private set; } = isPublished;
    public bool IsClearedForPublication { get; private set; } = isClearedForPublication;
}
