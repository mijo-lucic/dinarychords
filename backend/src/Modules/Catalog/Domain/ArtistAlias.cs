namespace DinaricChords.Catalog.Domain;

public sealed class ArtistAlias(Guid id, Guid artistId, string name)
{
    public Guid Id { get; private set; } = id;
    public Guid ArtistId { get; private set; } = artistId;
    public string Name { get; private set; } = name;
}
