namespace DinaricChords.Arrangements.Domain;

public sealed class Arrangement(Guid id, Guid songId, int displayOrder = 0)
{
    public Guid Id { get; private set; } = id;
    public Guid SongId { get; private set; } = songId;
    public int DisplayOrder { get; private set; } = displayOrder;
}
