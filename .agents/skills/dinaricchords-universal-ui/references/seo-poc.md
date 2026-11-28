# Expo Web SEO proof of concept

Use representative public song and artist URLs with original or cleared content. Include a missing slug, a private draft, and a song published after the initial build. Test the deployment behavior of each rendering option under evaluation.

| Check | Evidence |
| --- | --- |
| Direct URL and response | Open a deep link without client navigation. Inspect the HTTP status and raw HTML without relying on JavaScript. Verify that the intended public content is present and an unknown slug returns a genuine 404. |
| Metadata and discovery | Inspect per-page title, canonical URL, Open Graph metadata, applicable Schema.org data, and the XML sitemap. Check that each entry resolves to the intended public URL. |
| Publication freshness | Publish or update a cleared test revision in the test environment. Measure when the public HTML and sitemap reflect it. Record any rebuild, redeploy, or cache invalidation needed. |
| Visibility | Confirm drafts, restricted revisions, and private routes stay out of public HTML and the sitemap. |
| Performance | Measure representative routes under comparable conditions and record web-performance metrics and operational cost for the options tested. |

Use `pnpm build:web` and inspect `apps/universal/dist` for the static demo. Compare static generation and SSR against the plan's critical requirements before recommending a rendering mode. Record untested cases and any publication freshness target that still needs a product decision. A framework switch is a separate architecture decision if Expo Router cannot satisfy the requirements.
