using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace DinaricChords.Catalog.Domain;

public enum SubmissionStatus { Pending, Published, Rejected }

public sealed partial class SongSubmission(Guid id, Guid? contributorId, string artist, string title, string originalKey,
    string chordPro, DateTimeOffset submittedAt)
{
    public Guid Id { get; private set; } = id;
    public Guid? ContributorId { get; private set; } = contributorId;
    public string Artist { get; private set; } = artist;
    public string Title { get; private set; } = title;
    public string OriginalKey { get; private set; } = originalKey;
    public string ChordPro { get; private set; } = chordPro;
    public string[] Genres { get; init; } = [];
    public DateTimeOffset SubmittedAt { get; private set; } = submittedAt;
    public SubmissionStatus Status { get; private set; } = SubmissionStatus.Pending;
    public Guid? ReviewerId { get; private set; }
    public DateTimeOffset? ReviewedAt { get; private set; }
    public Guid? SongId { get; private set; }

    public void Review(Guid reviewerId, Guid? publishedSongId, DateTimeOffset reviewedAt)
    {
        if (Status != SubmissionStatus.Pending) throw new InvalidOperationException("The submission has already been reviewed.");
        ReviewerId = reviewerId;
        ReviewedAt = reviewedAt;
        SongId = publishedSongId;
        Status = publishedSongId.HasValue ? SubmissionStatus.Published : SubmissionStatus.Rejected;
    }

    public static string Slug(string name) => SlugSeparators().Replace(string.Concat(name.ToLowerInvariant()
        .Replace("đ", "dj", StringComparison.Ordinal).Normalize(NormalizationForm.FormD)
        .Where(value => CharUnicodeInfo.GetUnicodeCategory(value) != UnicodeCategory.NonSpacingMark)), "-").Trim('-');

    [GeneratedRegex(@"[^\p{L}\p{Nd}]+", RegexOptions.CultureInvariant)]
    private static partial Regex SlugSeparators();
}
