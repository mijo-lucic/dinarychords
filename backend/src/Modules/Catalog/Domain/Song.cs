namespace DinaricChords.Catalog.Domain;

public sealed class Song(Guid id, Guid artistId, string title, string slug, bool isPublished = false)
{
    public Guid Id { get; private set; } = id;
    public Guid ArtistId { get; private set; } = artistId;
    public string Title { get; private set; } = title;
    public string Slug { get; private set; } = slug;
    public bool IsPublished { get; private set; } = isPublished;
    public string[] Genres { get; init; } = [];
}
