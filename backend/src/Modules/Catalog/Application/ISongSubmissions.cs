using DinaricChords.Catalog.Domain;

namespace DinaricChords.Catalog.Application;

public sealed record SubmissionReceipt(Guid Id, SubmissionStatus Status, Guid? SongId);
public sealed record SubmissionItem(Guid Id, bool IsGuest, string Artist, string Title, string OriginalKey,
    string ChordPro, DateTimeOffset SubmittedAt, SubmissionStatus Status, DateTimeOffset? ReviewedAt, Guid? SongId, string[] Genres);
public sealed record SubmissionPage(IReadOnlyList<SubmissionItem> Items, int? NextPage);

public enum SubmissionConflict { RequestId, DuplicateSong, AlreadyReviewed, ConcurrentChange, DraftChanged, InvalidArrangement }
public sealed record SubmissionResult(SubmissionReceipt? Receipt, SubmissionConflict? Conflict = null);

public sealed record SongDraftUpdate(int Version, string Artist, string Title, string OriginalKey, string ChordPro, string[]? Genres = null);
public sealed record SongDraftDetails(Guid Id, int Version, string Artist, string Title, string OriginalKey, string ChordPro,
    DateTimeOffset UpdatedAt, string[] Genres);
public sealed record SongDraftSummary(Guid Id, string Artist, string Title, string OriginalKey, DateTimeOffset UpdatedAt);
public sealed record SongDraftPage(IReadOnlyList<SongDraftSummary> Items, int? NextPage);
public sealed record DraftSaveResult(SongDraftDetails? Draft, bool Conflict = false);

public interface ISongSubmissions
{
    Task<SubmissionResult> SubmitAsync(SongSubmission submission, CancellationToken cancellationToken);
    Task<SubmissionPage> ListForReviewAsync(SubmissionStatus status, int page, int pageSize, CancellationToken cancellationToken);
    Task<SubmissionPage> ListForContributorAsync(Guid contributorId, int page, int pageSize, CancellationToken cancellationToken);
    Task<SubmissionResult> ReviewAsync(Guid id, Guid reviewerId, bool publish, DateTimeOffset reviewedAt, CancellationToken cancellationToken);
    Task<SongDraftPage> ListDraftsAsync(Guid contributorId, int page, int pageSize, CancellationToken cancellationToken);
    Task<SongDraftDetails?> GetDraftAsync(Guid id, Guid contributorId, CancellationToken cancellationToken);
    Task<DraftSaveResult> SaveDraftAsync(Guid id, Guid contributorId, SongDraftUpdate input, DateTimeOffset now, CancellationToken cancellationToken);
    Task<SubmissionResult> SubmitDraftAsync(Guid id, Guid contributorId, SongDraftUpdate input, DateTimeOffset now, CancellationToken cancellationToken);
}
