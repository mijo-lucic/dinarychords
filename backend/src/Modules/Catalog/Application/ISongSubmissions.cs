using DinaricChords.Catalog.Domain;

namespace DinaricChords.Catalog.Application;

public sealed record SubmissionReceipt(Guid Id, SubmissionStatus Status, Guid? SongId);
public sealed record PendingSubmission(Guid Id, bool IsGuest, string Artist, string Title, string OriginalKey,
    string ChordPro, DateTimeOffset SubmittedAt);
public sealed record SubmissionPage(IReadOnlyList<PendingSubmission> Items, int? NextPage);

public enum SubmissionConflict { RequestId, DuplicateSong, AlreadyReviewed, ConcurrentChange }
public sealed record SubmissionResult(SubmissionReceipt? Receipt, SubmissionConflict? Conflict = null);

public interface ISongSubmissions
{
    Task<SubmissionResult> SubmitAsync(SongSubmission submission, CancellationToken cancellationToken);
    Task<SubmissionPage> ListPendingAsync(int page, int pageSize, CancellationToken cancellationToken);
    Task<SubmissionResult> ReviewAsync(Guid id, Guid reviewerId, bool publish, DateTimeOffset reviewedAt, CancellationToken cancellationToken);
}
