using DinaricChords.Arrangements.Domain;
using DinaricChords.Catalog.Application;
using DinaricChords.Catalog.Domain;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace DinaricChords.Infrastructure.Persistence;

internal sealed class SongSubmissions(DinaricChordsDbContext db) : ISongSubmissions
{
    public async Task<SubmissionResult> SubmitAsync(SongSubmission submission, CancellationToken cancellationToken)
    {
        var existing = await db.SongSubmissions.AsNoTracking().SingleOrDefaultAsync(row => row.Id == submission.Id, cancellationToken);
        if (existing is not null) return MatchSubmission(existing, submission);

        var artistSlug = SongSubmission.Slug(submission.Artist);
        var songSlug = SongSubmission.Slug(submission.Title);
        if (await (from song in db.Songs join artist in db.Artists on song.ArtistId equals artist.Id
                   where artist.Slug == artistSlug && song.Slug == songSlug select song.Id).AnyAsync(cancellationToken))
        {
            return new(null, SubmissionConflict.DuplicateSong);
        }

        db.SongSubmissions.Add(submission);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return Receipt(submission);
        }
        catch (DbUpdateException error) when (IsUniqueViolation(error))
        {
            db.Entry(submission).State = EntityState.Detached;
            existing = await db.SongSubmissions.AsNoTracking().SingleAsync(row => row.Id == submission.Id, cancellationToken);
            return MatchSubmission(existing, submission);
        }
    }

    public async Task<SubmissionPage> ListPendingAsync(int page, int pageSize, CancellationToken cancellationToken)
    {
        var items = await db.SongSubmissions.AsNoTracking().Where(row => row.Status == SubmissionStatus.Pending)
            .OrderBy(row => row.SubmittedAt).ThenBy(row => row.Id).Skip((page - 1) * pageSize).Take(pageSize + 1)
            .Select(row => new PendingSubmission(row.Id, row.ContributorId == null, row.Artist, row.Title, row.OriginalKey,
                row.ChordPro, row.SubmittedAt)).ToListAsync(cancellationToken);
        var hasMore = items.Count > pageSize;
        if (hasMore) items.RemoveAt(pageSize);
        return new(items, hasMore ? page + 1 : null);
    }

    public async Task<SubmissionResult> ReviewAsync(Guid id, Guid reviewerId, bool publish, DateTimeOffset reviewedAt,
        CancellationToken cancellationToken)
    {
        var submission = await db.SongSubmissions.SingleOrDefaultAsync(row => row.Id == id, cancellationToken);
        if (submission is null) return new(null);
        if (submission.Status != SubmissionStatus.Pending) return MatchReview(submission, publish);

        Guid? songId = null;
        if (publish)
        {
            var artistSlug = SongSubmission.Slug(submission.Artist);
            var songSlug = SongSubmission.Slug(submission.Title);
            var artist = await db.Artists.SingleOrDefaultAsync(row => row.Slug == artistSlug, cancellationToken);
            if (artist is null)
            {
                artist = new Artist(Guid.NewGuid(), submission.Artist, artistSlug);
                db.Artists.Add(artist);
            }
            else if (await db.Songs.AnyAsync(song => song.ArtistId == artist.Id && song.Slug == songSlug, cancellationToken))
            {
                return new(null, SubmissionConflict.DuplicateSong);
            }

            var song = new Song(Guid.NewGuid(), artist.Id, submission.Title, songSlug, isPublished: true);
            var arrangement = new Arrangement(Guid.NewGuid(), song.Id);
            db.Songs.Add(song);
            db.Arrangements.Add(arrangement);
            db.ArrangementRevisions.Add(new ArrangementRevision(Guid.NewGuid(), arrangement.Id, submission.OriginalKey,
                submission.ChordPro, isPublished: true, isClearedForPublication: true));
            songId = song.Id;
        }

        submission.Review(reviewerId, songId, reviewedAt);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return Receipt(submission);
        }
        catch (DbUpdateException error) when (error is DbUpdateConcurrencyException || IsUniqueViolation(error))
        {
            var current = await db.SongSubmissions.AsNoTracking().SingleAsync(row => row.Id == id, cancellationToken);
            return current.Status == SubmissionStatus.Pending
                ? new(null, SubmissionConflict.ConcurrentChange) : MatchReview(current, publish);
        }
    }

    private static SubmissionResult MatchSubmission(SongSubmission existing, SongSubmission requested) =>
        existing.ContributorId == requested.ContributorId && existing.Artist == requested.Artist && existing.Title == requested.Title
        && existing.OriginalKey == requested.OriginalKey && existing.ChordPro == requested.ChordPro
            ? Receipt(existing) : new(null, SubmissionConflict.RequestId);

    private static SubmissionResult MatchReview(SongSubmission submission, bool publish) =>
        (submission.Status == SubmissionStatus.Published) == publish
            ? Receipt(submission) : new(null, SubmissionConflict.AlreadyReviewed);

    private static SubmissionResult Receipt(SongSubmission submission) =>
        new(new SubmissionReceipt(submission.Id, submission.Status, submission.SongId));

    private static bool IsUniqueViolation(DbUpdateException error) =>
        error.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation };
}
