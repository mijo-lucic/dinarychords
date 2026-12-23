using DinaricChords.Catalog.Application;
using DinaricChords.Catalog.Domain;
using Microsoft.EntityFrameworkCore;

namespace DinaricChords.Infrastructure.Persistence;

internal sealed partial class SongSubmissions
{
    public async Task<SongDraftPage> ListDraftsAsync(Guid contributorId, int page, int pageSize, CancellationToken cancellationToken)
    {
        var items = await db.SongDrafts.AsNoTracking()
            .Where(row => row.ContributorId == contributorId && row.SubmissionId == null)
            .OrderByDescending(row => row.UpdatedAt).ThenByDescending(row => row.Id)
            .Skip((page - 1) * pageSize).Take(pageSize + 1)
            .Select(row => new SongDraftSummary(row.Id, row.Artist, row.Title, row.OriginalKey, row.UpdatedAt))
            .ToListAsync(cancellationToken);
        var hasMore = items.Count > pageSize;
        if (hasMore) items.RemoveAt(pageSize);
        return new(items, hasMore ? page + 1 : null);
    }

    public async Task<SongDraftDetails?> GetDraftAsync(Guid id, Guid contributorId, CancellationToken cancellationToken)
    {
        var draft = await OwnedDraft(id, contributorId).AsNoTracking()
            .SingleOrDefaultAsync(row => row.SubmissionId == null, cancellationToken);
        return draft is null ? null : DraftDetails(draft);
    }

    public async Task<DraftSaveResult> SaveDraftAsync(Guid id, Guid contributorId, SongDraftUpdate input, DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var draft = await OwnedDraft(id, contributorId).SingleOrDefaultAsync(cancellationToken);
        var creating = draft is null;
        if (draft is null)
        {
            if (input.Version != 0) return new(null);
            draft = new SongDraft(id, contributorId);
            db.SongDrafts.Add(draft);
        }
        else if (draft.SubmissionId.HasValue || draft.Version != input.Version)
        {
            return MatchDraftSave(draft, input);
        }

        draft.Save(input.Artist, input.Title, input.OriginalKey, input.ChordPro, input.Genres ?? draft.Genres, now);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return new(DraftDetails(draft));
        }
        catch (DbUpdateException error) when (error is DbUpdateConcurrencyException || (creating && IsUniqueViolation(error)))
        {
            var current = await OwnedDraft(id, contributorId).AsNoTracking().SingleOrDefaultAsync(cancellationToken);
            return MatchDraftSave(current, input);
        }
    }

    public async Task<SubmissionResult> SubmitDraftAsync(Guid id, Guid contributorId, SongDraftUpdate input, DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var draft = await OwnedDraft(id, contributorId).SingleOrDefaultAsync(cancellationToken);
        if (draft is null) return new(null);
        if (draft.SubmissionId.HasValue || draft.Version != input.Version)
        {
            return await MatchDraftSubmissionAsync(draft, input, cancellationToken);
        }
        if (await SongExistsAsync(input.Artist, input.Title, cancellationToken))
        {
            return new(null, SubmissionConflict.DuplicateSong);
        }

        var submission = new SongSubmission(Guid.NewGuid(), contributorId, input.Artist, input.Title, input.OriginalKey, input.ChordPro, now)
        {
            Genres = input.Genres ?? draft.Genres
        };
        db.SongSubmissions.Add(submission);
        draft.Complete(submission.Id, now);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return Receipt(submission);
        }
        catch (DbUpdateConcurrencyException)
        {
            var current = await OwnedDraft(id, contributorId).AsNoTracking().SingleAsync(cancellationToken);
            return await MatchDraftSubmissionAsync(current, input, cancellationToken);
        }
    }

    private IQueryable<SongDraft> OwnedDraft(Guid id, Guid contributorId) =>
        db.SongDrafts.Where(row => row.Id == id && row.ContributorId == contributorId);

    private static SongDraftDetails DraftDetails(SongDraft draft) =>
        new(draft.Id, draft.Version, draft.Artist, draft.Title, draft.OriginalKey, draft.ChordPro, draft.UpdatedAt, draft.Genres);

    private static DraftSaveResult MatchDraftSave(SongDraft? draft, SongDraftUpdate input)
    {
        if (draft is null) return new(null);
        if (draft.SubmissionId is null && draft.Version == input.Version + 1
            && draft.Artist == input.Artist && draft.Title == input.Title && draft.OriginalKey == input.OriginalKey
            && draft.ChordPro == input.ChordPro && (input.Genres is null || draft.Genres.SequenceEqual(input.Genres)))
        {
            return new(DraftDetails(draft));
        }
        return new(null, Conflict: true);
    }

    private async Task<SubmissionResult> MatchDraftSubmissionAsync(SongDraft draft, SongDraftUpdate input,
        CancellationToken cancellationToken)
    {
        if (draft.SubmissionId is { } submissionId && draft.Version == input.Version + 1)
        {
            var existing = await db.SongSubmissions.AsNoTracking().SingleAsync(row => row.Id == submissionId, cancellationToken);
            if (existing.Artist == input.Artist && existing.Title == input.Title && existing.OriginalKey == input.OriginalKey
                && existing.ChordPro == input.ChordPro && (input.Genres is null || existing.Genres.SequenceEqual(input.Genres)))
            {
                return Receipt(existing);
            }
        }
        return new(null, SubmissionConflict.DraftChanged);
    }
}
