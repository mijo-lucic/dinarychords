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

internal static class SubmissionEndpoints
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
        submissions.MapGet("/", PendingAsync).WithName("ListPendingSubmissions")
            .RequireAuthorization(AccountPolicies.Administrator).ProducesProblem(401).ProducesProblem(403);
        submissions.MapPut("/{id:guid}/review", ReviewAsync).WithName("ReviewSongSubmission")
            .RequireAuthorization(AccountPolicies.Administrator).ProducesProblem(401).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409);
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
        if (!ValidName(artist, 200)) errors["artist"] = ["Enter an artist name of up to 200 characters."];
        if (!ValidName(title, 250)) errors["title"] = ["Enter a song title of up to 250 characters."];
        if (!ChordProSubmission.IsValidKey(originalKey)) errors["originalKey"] = ["Enter a musical key such as C, F# or Am."];
        if (!ChordProSubmission.IsValid(chordPro, title, artist, originalKey))
        {
            errors["chordPro"] = ["Enter a ChordPro arrangement with bracketed chords, matching metadata and up to 32,000 characters."];
        }
        if (!input.RightsAttested) errors["rightsAttested"] = ["Confirm that you have permission to share this material."];
        if (errors.Count > 0) return TypedResults.ValidationProblem(errors);

        var submission = new SongSubmission(input.Id, contributor, artist, title, originalKey, chordPro, clock.GetUtcNow());
        var result = await submissions.SubmitAsync(submission, cancellationToken);
        return result.Receipt is { } receipt ? TypedResults.Ok(receipt) : Conflict(result.Conflict);
    }

    private static async Task<Results<Ok<SubmissionPage>, ValidationProblem>> PendingAsync(ISongSubmissions submissions,
        CancellationToken cancellationToken, int page = 1, int pageSize = 10)
    {
        if (Paging.Validate(page, pageSize) is { } problem) return problem;
        return TypedResults.Ok(await submissions.ListPendingAsync(page, pageSize, cancellationToken));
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

    private static ProblemHttpResult Conflict(SubmissionConflict? conflict) => TypedResults.Problem(conflict switch
    {
        SubmissionConflict.DuplicateSong => "A song with this title already exists for this artist.",
        SubmissionConflict.RequestId => "This request ID was already used for a different submission.",
        SubmissionConflict.AlreadyReviewed => "This submission has already been reviewed.",
        _ => "The catalog changed while reviewing this submission. Refresh the queue and retry."
    }, statusCode: StatusCodes.Status409Conflict);
}

internal sealed record NewSongSubmission(Guid Id, string Artist, string Title, string OriginalKey, string ChordPro, bool RightsAttested);
internal sealed record SubmissionReview(string Decision, bool RightsCleared);
