# Milestone 2 audit — Research Engine

Audit date: 2026-08-15  
References: [`docs/master-spec.md`](master-spec.md), [`docs/milestone-1-audit.md`](milestone-1-audit.md), [`docs/model-routing.md`](model-routing.md), and the implementation under `packages/research`, `apps/dashboard`, and `packages/database`.

## Status

`OPERATIONALLY COMPLETE — fixture and live-source validation PASS.` The research package, dashboard/API surface, worker registration, selectable research mode, provenance, security controls, and live public-web flow were exercised end to end. Milestone 3 was not started.

## Scope and evidence checklist

| Requested Milestone 2 scope | Status | Evidence to record |
| --- | --- | --- |
| Research query planning from an approved topic | `IMPLEMENTED` | Approved-topic gate, deterministic query plan, and research-start activity are implemented in `packages/research`. |
| Source provenance and credibility ranking | `IMPLEMENTED` | Source URL, publisher, type, retrieval metadata, credibility score, and deterministic ranking are persisted by the research handler. |
| Claim extraction and source links | `IMPLEMENTED` | Claims, importance, confidence, support/contradiction links, and evidence excerpts are persisted. |
| Verification statuses | `IMPLEMENTED` | `VERIFIED`, `SUPPORTED`, `PARTIALLY_SUPPORTED`, `UNVERIFIED`, and `CONFLICTING` derivation is implemented. |
| Research brief | `IMPLEMENTED` | Timeline, key facts, key numbers, entities, mechanisms, hooks, visuals, source IDs, claim IDs, and confidence are assembled. |
| Research warnings | `IMPLEMENTED` | Unsupported claims, contradictory evidence, numeric/date conflicts, missing dates, failed sources, and low-credibility critical claims produce warnings. |
| Durable job and project state | `PASS` | Live research queued idempotently, transitioned `IDEA → RESEARCHING → RESEARCH_COMPLETE`, and preserved source/claim/brief counts when reused. |
| Dashboard/API surface | `PASS` | The production dashboard started and its research GET returned the live brief, 8 sources, 15 claims, links, warnings, and `LIVE` provenance. |
| Local/free provider boundary | `PASS` | Fixture mode is local. Live mode used the keyless DuckDuckGo HTML adapter and bounded public HTTP; the provider was `FREE`, `FREE_MODE=true`, and fixture fallback did not occur. |
| Mode and failure provenance | `PASS` | Briefs persist `LIVE`, `FIXTURE`, `PARTIAL`, or `FAILED` semantics plus provider, live/fixture counts, completion time, and diagnostics; the dashboard displays them explicitly. |
| Security regression | `PASS` | Tests cover private/loopback IPv4 and IPv6, nested FREE_MODE blocking, URL normalization, redirects/options, and malformed/blocked targets. Live retrieval retained DNS revalidation, timeout through body streaming, response-size, redirect, and content-type limits. |
| Milestone boundary | `PASS` | No Milestone 3 script/stage implementation was added. |

## Validation results

Validation ran in a clean isolated copy so the user's already-running development processes and native module handles were not disturbed.

```text
pnpm install    -> PASS; frozen lockfile, 13 workspace projects
pnpm check      -> PASS
lint            -> PASS
typecheck       -> PASS; 12 projects
tests           -> PASS; 6 files, 28 tests
dashboard build -> PASS; Next.js production build and route generation
worker build    -> PASS; ESM bundle, source map, and declarations
worker runtime  -> PASS; production bundle started, migrated/configured, logged FREE_MODE and research mode, then received a clean shutdown request
dashboard API   -> PASS; production server returned persisted live research
```

Live-source smoke evidence:

```text
Topic             -> Why the Boeing 737 MAX Was Grounded Worldwide
Project/job       -> RESEARCH_COMPLETE / SUCCEEDED
researchMode      -> LIVE
Provider          -> live-web-research; FREE
Sources           -> 8 live, 0 fixture, 6 domains
Primary sources   -> 3 (House committee and FAA)
Reputable news    -> 2 (AP News)
Claims/links      -> 15 / 15; every claim linked to persisted evidence
Claim statuses    -> 0 verified, 15 supported, 0 partial, 0 conflicting, 0 unverified, 0 rejected
Confidence        -> 58.32
Duplicate check   -> source, claim, link, and brief ID counts unchanged on reuse
Parsed content    -> all 8 persisted URLs re-fetched and parsed to non-empty text
```

The live adapter recorded failures rather than hiding them: unsupported public PDFs, an access-challenge page, and an HTTP 403 were excluded. No fixture source was inserted into the live result.

## Model routing record

Per [`docs/model-routing.md`](model-routing.md): Sol owned architecture, security audit, and validation; Terra owned core and dashboard implementation; Luna owned documentation, type, and lint cleanup. There was no model-capability escalation. The only escalation activity was a sandbox-permission attempt; no circumvention was used.

## Open risks and intentional limitations

- DuckDuckGo's HTML endpoint is unofficial and can change markup, rate-limit, or become unavailable. Such runs surface `PARTIAL` or `FAILED`; they never silently masquerade fixture data as live evidence.
- HTML parsing and claim extraction remain intentionally heuristic. The smoke run produced only single-source `SUPPORTED` claims, no cross-source `VERIFIED` claims, and a moderate 58.32 confidence score; editorial review is still required.
- PDF retrieval/parsing is intentionally unsupported in M2, so official PDF reports are recorded as skipped diagnostics rather than bypassing the content-type policy.
- Publication dates can be absent, and access challenges/boilerplate require continuing parser regression coverage.
- Authentication, authorization, CSRF protection, multi-worker deployment, and production source-fetching remain outside this milestone unless explicitly authorized.

## Explicitly deferred beyond Milestone 2

Script generation and review, storyboard, asset search/cache/provenance, voiceover, rendering, subtitles, music/SFX, thumbnails, metadata, QC, YouTube upload/publish, analytics, Shorts, multi-channel orchestration, and Milestone 3 implementation.

Milestone 2 is operationally complete under its documented local/free constraints. Milestone 3 remains explicitly deferred.
