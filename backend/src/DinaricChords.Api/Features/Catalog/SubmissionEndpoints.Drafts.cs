using DinaricChords.Api.Features.Identity;
using DinaricChords.Arrangements.Application;
using DinaricChords.Catalog.Application;
using DinaricChords.Identity;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace DinaricChords.Api.Features.Catalog;

internal static partial class SubmissionEndpoints
{
    private static void MapDraftEndpoints(RouteGroupBuilder submissions)
    {
        var drafts = submissions.MapGroup("/mine/drafts").RequireAuthorization(AccountPolicies.Registered)
            .ProducesProblem(401).ProducesProblem(403);
        drafts.MapGet("/", ListDraftsAsync).WithName("ListMySongDrafts");
        drafts.MapGet("/{id:guid}", GetDraftAsync).WithName("GetMySongDraft").ProducesProblem(404);
        drafts.MapPut("/{id:guid}", SaveDraftAsync).WithName("SaveMySongDraft")
            .RequireAuthorization(AccountPolicies.Musician)
            .WithMetadata(new RequestSizeLimitAttribute(256 * 1024)).ProducesProblem(404).ProducesProblem(409).ProducesProblem(413);
        drafts.MapPost("/{id:guid}/submit", SubmitDraftAsync).WithName("SubmitMySongDraft")
            .RequireAuthorization(AccountPolicies.Musician)
            .WithMetadata(new RequestSizeLimitAttribute(256 * 1024)).RequireRateLimiting(RateLimitPolicy)
            .ProducesProblem(404).ProducesProblem(409).ProducesProblem(413).ProducesProblem(429);
    }

    private static async Task<Results<Ok<SongDraftPage>, ValidationProblem, ForbidHttpResult>> ListDraftsAsync(HttpContext context,
        AccountSessions sessions, ISongSubmissions submissions, CancellationToken cancellationToken, int page = 1, int pageSize = 10)
    {
        if (await sessions.FindActiveAsync(context.User, cancellationToken) is not { } owner)
            return TypedResults.Forbid(authenticationSchemes: [IdentitySetup.ApiSession]);
        if (Paging.Validate(page, pageSize) is { } problem) return problem;
        return TypedResults.Ok(await submissions.ListDraftsAsync(owner.Id, page, pageSize, cancellationToken));
    }

    private static async Task<Results<Ok<SongDraftDetails>, NotFound, ForbidHttpResult>> GetDraftAsync(Guid id,
        HttpContext context, AccountSessions sessions, ISongSubmissions submissions, CancellationToken cancellationToken)
    {
        if (await sessions.FindActiveAsync(context.User, cancellationToken) is not { } owner)
            return TypedResults.Forbid(authenticationSchemes: [IdentitySetup.ApiSession]);
        var draft = await submissions.GetDraftAsync(id, owner.Id, cancellationToken);
        return draft is null ? TypedResults.NotFound() : TypedResults.Ok(draft);
    }

    private static async Task<Results<Ok<SongDraftDetails>, ValidationProblem, NotFound, ProblemHttpResult, ForbidHttpResult>>
        SaveDraftAsync(Guid id, SongDraftUpdate input, HttpContext context, AccountSessions sessions, IAntiforgery antiforgery,
            ISongSubmissions submissions, TimeProvider clock, CancellationToken cancellationToken)
    {
        if (!await AccountEndpoints.ValidateMutationAsync(context, antiforgery)
            || await sessions.FindActiveAsync(context.User, cancellationToken) is not { } owner)
            return TypedResults.Forbid(authenticationSchemes: [IdentitySetup.ApiSession]);

        var draft = NormalizeDraft(input);
        var errors = ValidateDraftIdentity(id, draft.Version, minimumVersion: 0);
        draft = draft with { Genres = ValidateGenres(draft.Genres, errors) };
        if (!ValidDraftField(draft.Artist, 200)) errors["artist"] = ["Limit the artist name to 200 characters."];
        if (!ValidDraftField(draft.Title, 250)) errors["title"] = ["Limit the title to 250 characters."];
        if (!ValidDraftField(draft.OriginalKey, 32)) errors["originalKey"] = ["Limit the key to 32 characters."];
        if (draft.ChordPro.Length > ChordProSubmission.MaxLength
            || draft.ChordPro.Any(character => char.IsControl(character) && character is not ('\n' or '\t')))
        {
            errors["chordPro"] = ["Limit the arrangement to 32,000 characters and remove unsupported control characters."];
        }
        if (errors.Count > 0) return TypedResults.ValidationProblem(errors);

        var result = await submissions.SaveDraftAsync(id, owner.Id, draft, clock.GetUtcNow(), cancellationToken);
        if (result.Draft is { } saved) return TypedResults.Ok(saved);
        return result.Conflict ? Conflict(SubmissionConflict.DraftChanged) : TypedResults.NotFound();
    }

    private static async Task<Results<Ok<SubmissionReceipt>, ValidationProblem, NotFound, ProblemHttpResult, ForbidHttpResult>>
        SubmitDraftAsync(Guid id, SongDraftSubmission input, HttpContext context, AccountSessions sessions, IAntiforgery antiforgery,
            ISongSubmissions submissions, TimeProvider clock, CancellationToken cancellationToken)
    {
        if (!await AccountEndpoints.ValidateMutationAsync(context, antiforgery)
            || await sessions.FindActiveAsync(context.User, cancellationToken) is not { } owner)
            return TypedResults.Forbid(authenticationSchemes: [IdentitySetup.ApiSession]);
        if (input.Draft is null)
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["draft"] = ["Supply the draft version and content."] });

        var draft = NormalizeDraft(input.Draft);
        var errors = ValidateDraftIdentity(id, draft.Version, minimumVersion: 1);
        draft = draft with { Genres = ValidateGenres(draft.Genres, errors) };
        ValidateSubmission(draft.Artist, draft.Title, draft.OriginalKey, draft.ChordPro, input.RightsAttested, errors);
        if (errors.Count > 0) return TypedResults.ValidationProblem(errors);

        var result = await submissions.SubmitDraftAsync(id, owner.Id, draft, clock.GetUtcNow(), cancellationToken);
        if (result.Receipt is { } receipt) return TypedResults.Ok(receipt);
        return result.Conflict.HasValue ? Conflict(result.Conflict) : TypedResults.NotFound();
    }

    private static SongDraftUpdate NormalizeDraft(SongDraftUpdate input) => input with
    {
        Artist = input.Artist?.Trim() ?? "",
        Title = input.Title?.Trim() ?? "",
        OriginalKey = input.OriginalKey?.Trim() ?? "",
        ChordPro = input.ChordPro?.ReplaceLineEndings("\n") ?? ""
    };

    private static Dictionary<string, string[]> ValidateDraftIdentity(Guid id, int version, int minimumVersion)
    {
        var errors = new Dictionary<string, string[]>();
        if (id == Guid.Empty) errors["id"] = ["Supply a draft ID."];
        if (version < minimumVersion || version == int.MaxValue) errors["version"] = ["Supply a valid draft version."];
        return errors;
    }

    private static bool ValidDraftField(string value, int max) => value.Length <= max && !value.Any(char.IsControl);
}

internal sealed record SongDraftSubmission(SongDraftUpdate Draft, bool RightsAttested);
