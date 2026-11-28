---
name: dinaricchords-content-workflow
description: Implement or review DinaricChords contribution drafts, revision review, moderation, publication rights, or takedown behavior. Use when a change affects which catalog content is visible and to whom.
---

# Protect catalog publication and revisions

1. Identify the actor, the exact revision, and the requested transition. Model a private draft, submission for review, review outcomes (approved, changes required, or rejected), and publication as explicit server-controlled states. Use the project's established state names when present.
2. Validate ChordPro, required fields, and duplicate rules on the server. Test ownership for contributor operations and role or policy checks for moderator and administrator actions. Bind approval to a specific revision. Revisions created after approval require their own review.
3. At publication, require both approval and the applicable publication rights. Preserve the revision history and record who performed each consequential transition. Keep status changes and the public revision pointer consistent when reviewers act concurrently or requests are retried.
4. Treat publication, restriction, and takedown as changes to every public read surface. Apply visibility to detail reads, search, feeds, sitemap, generated pages, and shared caches where present. Refresh or invalidate affected representations after the state change commits. Respect rights restrictions on offline downloads when that feature is in scope.
5. Use original or cleared material for examples. Keep licensing evidence, territorial restrictions, and takedown status associated with the affected content when that metadata exists. Use the recorded rights decision to determine visibility.

Verify that a guest can read a cleared published revision, the author can access their permitted draft, and an unauthorized user cannot read or mutate it. Include the changed failure path, such as concurrent approval, a draft revision submitted after publication, or cached content remaining visible after takedown.
