using DinaricChords.Api.Features.Identity;
using DinaricChords.Arrangements.Application;
using DinaricChords.Catalog.Application;
using DinaricChords.Catalog.Domain;
using DinaricChords.Identity;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace DinaricChords.Api.Features.Catalog;

internal static partial class SubmissionEndpoints
{
    internal const string Path = "/api/v1/song-submissions";
    internal const string RateLimitPolicy = "song-submission";

    internal static void MapSubmissionEndpoints(this RouteGroupBuilder v1)
    {
        var submissions = v1.MapGroup("/song-submissions").WithTags("Song submissions");
        submissions.MapPost("/", SubmitAsync).WithName("SubmitSong")
            .WithMetadata(new OptionalAccount(), new RequestSizeLimitAttribute(256 * 1024))
            .RequireRateLimiting(RateLimitPolicy).ProducesProblem(401).ProducesProblem(403).ProducesProblem(409)
            .ProducesProblem(413).ProducesProblem(429);
        submissions.MapGet("/", ListForReviewAsync).WithName("ListPendingSubmissions")
            .WithSummary("List submissions for administrative review, defaulting to pending")
            .RequireAuthorization(AccountPolicies.Administrator).ProducesProblem(401).ProducesProblem(403);
        submissions.MapGet("/mine", MineAsync).WithName("ListMySubmissions")
            .WithSummary("List submissions linked to the active account")
            .RequireAuthorization(AccountPolicies.Registered).ProducesProblem(401).ProducesProblem(403);
        submissions.MapPut("/{id:guid}/review", ReviewAsync).WithName("ReviewSongSubmission")
            .RequireAuthorization(AccountPolicies.Administrator).ProducesProblem(401).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409);
        MapDraftEndpoints(submissions);
    }

    private static async Task<Results<Ok<SubmissionReceipt>, ValidationProblem, ProblemHttpResult, ChallengeHttpResult, ForbidHttpResult>>
        SubmitAsync(NewSongSubmission input, HttpContext context, AccountSessions sessions, IAntiforgery antiforgery,
            ISongSubmissions submissions, TimeProvider clock, CancellationToken cancellationToken)
    {
        Guid? contributor = null;
        var authentication = await context.AuthenticateAsync(IdentitySetup.ApiSession);
        if (authentication.Principal is { } principal)
        {
            // Antiforgery binds the request token to the authenticated browser identity.
            context.User = principal;
            if (await sessions.FindActiveAsync(principal, cancellationToken) is not { } user
                || !await sessions.HasRoleAsync(principal, user, AccountPolicies.Musician)
                || !await AccountEndpoints.ValidateMutationAsync(context, antiforgery))
            {
                return TypedResults.Forbid(authenticationSchemes: [IdentitySetup.ApiSession]);
            }
            contributor = user.Id;
        }
        else if (AccountEndpoints.IsBearer(context))
        {
            return TypedResults.Challenge(authenticationSchemes: [IdentitySetup.ApiSession]);
        }

        var errors = new Dictionary<string, string[]>();
        var artist = input.Artist?.Trim() ?? "";
        var title = input.Title?.Trim() ?? "";
        var originalKey = input.OriginalKey?.Trim() ?? "";
        var chordPro = input.ChordPro?.ReplaceLineEndings("\n") ?? "";
        if (input.Id == Guid.Empty) errors["id"] = ["Supply a unique request ID."];
        ValidateSubmission(artist, title, originalKey, chordPro, input.RightsAttested, errors);
        var genres = ValidateGenres(input.Genres, errors);
        if (errors.Count > 0) return TypedResults.ValidationProblem(errors);

        var submission = new SongSubmission(input.Id, contributor, artist, title, originalKey, chordPro, clock.GetUtcNow())
        {
            Genres = genres ?? []
        };
        var result = await submissions.SubmitAsync(submission, cancellationToken);
        return result.Receipt is { } receipt ? TypedResults.Ok(receipt) : Conflict(result.Conflict);
    }

    private static void ValidateSubmission(string artist, string title, string originalKey, string chordPro,
        bool rightsAttested, Dictionary<string, string[]> errors)
    {
        if (!ValidName(artist, 200)) errors["artist"] = ["Enter an artist name of up to 200 characters."];
        if (!ValidName(title, 250)) errors["title"] = ["Enter a song title of up to 250 characters."];
        if (!ChordProSubmission.IsValidKey(originalKey)) errors["originalKey"] = ["Enter a musical key such as C, F# or Am."];
        if (!ChordProSubmission.IsValid(chordPro, title, artist, originalKey))
        {
            errors["chordPro"] = ["Enter a ChordPro arrangement with bracketed chords, matching metadata, valid optional performance timing and up to 32,000 characters."];
        }
        if (!rightsAttested) errors["rightsAttested"] = ["Confirm that you have permission to share this material."];
    }

    private static async Task<Results<Ok<SubmissionPage>, ValidationProblem>> ListForReviewAsync(ISongSubmissions submissions,
        CancellationToken cancellationToken, int page = 1, int pageSize = 10, string status = "pending")
    {
        if (Paging.Validate(page, pageSize) is { } problem) return problem;
        SubmissionStatus? filter = status switch
        {
            "pending" => SubmissionStatus.Pending,
            "published" => SubmissionStatus.Published,
            "rejected" => SubmissionStatus.Rejected,
            _ => null
        };
        if (filter is null)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["status"] = ["Choose pending, published or rejected."]
            });
        }
        return TypedResults.Ok(await submissions.ListForReviewAsync(filter.Value, page, pageSize, cancellationToken));
    }

    private static async Task<Results<Ok<SubmissionPage>, ValidationProblem, ForbidHttpResult>> MineAsync(HttpContext context,
        AccountSessions sessions, ISongSubmissions submissions, CancellationToken cancellationToken, int page = 1, int pageSize = 10)
    {
        if (await sessions.FindActiveAsync(context.User, cancellationToken) is not { } contributor)
        {
            return TypedResults.Forbid(authenticationSchemes: [IdentitySetup.ApiSession]);
        }
        if (Paging.Validate(page, pageSize) is { } problem) return problem;
        return TypedResults.Ok(await submissions.ListForContributorAsync(contributor.Id, page, pageSize, cancellationToken));
    }

    private static async Task<Results<Ok<SubmissionReceipt>, ValidationProblem, ProblemHttpResult, NotFound, ForbidHttpResult>>
        ReviewAsync(Guid id, SubmissionReview input, HttpContext context, AccountSessions sessions, IAntiforgery antiforgery,
            ISongSubmissions submissions, TimeProvider clock, CancellationToken cancellationToken)
    {
        if (!await AccountEndpoints.ValidateMutationAsync(context, antiforgery)
            || await sessions.FindActiveAsync(context.User, cancellationToken) is not { } reviewer)
        {
            return TypedResults.Forbid(authenticationSchemes: [IdentitySetup.ApiSession]);
        }

        if (input.Decision is not ("publish" or "reject") || (input.Decision == "publish" && !input.RightsCleared))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["decision"] = ["Choose publish or reject. Publication requires confirmation of rights clearance."]
            });
        }

        var result = await submissions.ReviewAsync(id, reviewer.Id, input.Decision == "publish", clock.GetUtcNow(), cancellationToken);
        if (result.Receipt is { } receipt) return TypedResults.Ok(receipt);
        return result.Conflict.HasValue ? Conflict(result.Conflict) : TypedResults.NotFound();
    }

    private static bool ValidName(string value, int max) => value.Length is > 0 && value.Length <= max
        && !value.Any(char.IsControl) && SongSubmission.Slug(value) is { Length: > 0 } slug && slug.Length <= max;

    private static string[]? ValidateGenres(string[]? input, Dictionary<string, string[]> errors)
    {
        if (input is null) return null;
        if (SongGenres.TryNormalize(input, out var genres)) return genres;
        errors["genres"] = [$"Enter up to {SongGenres.MaxCount} genres of 1–{SongGenres.MaxLength} characters each, without commas or control characters."];
        return null;
    }

    private static ProblemHttpResult Conflict(SubmissionConflict? conflict) => TypedResults.Problem(conflict switch
    {
        SubmissionConflict.DuplicateSong => "A song with this title already exists for this artist.",
        SubmissionConflict.RequestId => "This request ID was already used for a different submission.",
        SubmissionConflict.AlreadyReviewed => "This submission has already been reviewed.",
        SubmissionConflict.DraftChanged => "The draft has been changed or submitted since this version was opened.",
        SubmissionConflict.InvalidArrangement => "The submitted arrangement or its timing is invalid.",
        _ => "The catalog changed while reviewing this submission. Refresh the queue and retry."
    }, statusCode: StatusCodes.Status409Conflict,
        type: conflict == SubmissionConflict.DraftChanged ? "urn:dinaricchords:draft-changed" : null);
}

internal sealed record NewSongSubmission(Guid Id, string Artist, string Title, string OriginalKey, string ChordPro,
    bool RightsAttested, string[]? Genres = null);
internal sealed record SubmissionReview(string Decision, bool RightsCleared);
