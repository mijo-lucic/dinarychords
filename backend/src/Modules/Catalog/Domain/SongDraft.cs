namespace DinaricChords.Catalog.Domain;

public sealed class SongDraft(Guid id, Guid contributorId)
{
    public Guid Id { get; private set; } = id;
    public Guid ContributorId { get; private set; } = contributorId;
    public Guid? SubmissionId { get; private set; }
    public string Artist { get; private set; } = "";
    public string Title { get; private set; } = "";
    public string OriginalKey { get; private set; } = "";
    public string ChordPro { get; private set; } = "";
    public string[] Genres { get; private set; } = [];
    public int Version { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public void Save(string artist, string title, string originalKey, string chordPro, string[] genres, DateTimeOffset now)
    {
        if (SubmissionId.HasValue) throw new InvalidOperationException("This draft has been submitted.");
        Artist = artist;
        Title = title;
        OriginalKey = originalKey;
        ChordPro = chordPro;
        Genres = genres;
        UpdatedAt = now;
        Version++;
    }

    public void Complete(Guid submissionId, DateTimeOffset now)
    {
        Save("", "", "", "", [], now);
        SubmissionId = submissionId;
    }
}
