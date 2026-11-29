namespace DinaricChords.Catalog.Domain;

public sealed class Artist(Guid id, string name, string slug)
{
    public Guid Id { get; private set; } = id;
    public string Name { get; private set; } = name;
    public string Slug { get; private set; } = slug;
}
