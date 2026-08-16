# Milestone 3 audit — Script Engine

Audit date: 2026-08-15  
References: `docs/master-spec.md`, `docs/milestone-2-audit.md`, `docs/model-routing.md`, and `docs/milestone-3-test-matrix.md`.

## Status

`PASS — Milestone 3 is implemented and operationally validated.` The implementation stops at `SCRIPT_REVIEW`; no Milestone 4 storyboard or later production work was started.

## Delivered scope

| Requirement | Status | Evidence |
| --- | --- | --- |
| Research brief input and project state | `PASS` | `ScriptService` accepts only the attached approved topic on a `RESEARCH_COMPLETE` project and transitions it atomically to `SCRIPTING`. |
| Durable script/version model | `PASS` | Scripts, per-revision sections, claim coverage, scores, reviews, and activity events persist in SQLite. Prior revision history is retained. |
| Documentary structure | `PASS` | Adaptive structures of at least three ordered sections are accepted; the local fixture emits nine sections from `COLD_OPEN` through `FINAL_TAKEAWAY`. |
| Grounding | `PASS` | Section claim IDs are checked against persisted project claims. Conflicting/unverified/rejected claims are omitted; low-confidence claims use qualified language and remain visibly flagged. |
| Quality scoring | `PASS` | Hook, pacing, curiosity, clarity, repetition, AI-cliché safety, factual safety, overall score, word count, and WPM-based duration are persisted on a 0–100 scale. |
| Reviewer and bounded revision | `PASS` | Eleven typed finding categories and targeted revision instructions are persisted. Automatic revisions are configurable from 0–5, default 2. |
| Durable worker behavior | `PASS` | Idempotent job enqueue, leases, retry, reuse, activity logging, and terminal project transition are covered by integration tests. |
| Dashboard/API | `PASS` | Generate/poll/reload flow, script status, sections, supporting claims, metrics, revision data, and risk warnings are exposed by the production Next.js route. |
| FREE_MODE | `PASS` | The worker uses the `LOCAL` deterministic writer/reviewer behind `ProviderPolicyGate`; tests prove `PAID` writer/reviewer calls are blocked before invocation. |

## Validation results

Validation ran in a clean isolated workspace copy because the user's root `node_modules` was intentionally left untouched.

```text
pnpm install --frozen-lockfile --offline -> PASS (373 lock entries verified)
pnpm lint                              -> PASS (0 warnings)
pnpm typecheck                         -> PASS (13 workspace projects)
pnpm test                              -> PASS (8 files, 40 tests)
pnpm build                             -> PASS (worker + Next.js production build)
Worker runtime                         -> PASS (compiled worker started in FREE_MODE and shut down cleanly)
Dashboard production API              -> PASS (Boeing script read from persistent SQLite DB)
```

## Boeing live-research smoke

Input was the completed Milestone 2 live research database for “Why the Boeing 737 MAX Was Grounded Worldwide”. Milestone 3 performed no new web research and made no paid call. The resulting database is `data/milestone-3-boeing.db` and is the M4 handoff source.

| Metric | Result |
| --- | --- |
| Project / job / script | `SCRIPT_REVIEW` / `SUCCEEDED` / `APPROVED` |
| Provider / cost boundary | `deterministic-local-script-fixture` / `LOCAL`, `FREE_MODE=true` |
| Script size | 1,698 words; 703 seconds (11.7 minutes at 145 WPM) |
| Structure | 9 ordered sections; 9 persisted current-version sections |
| Revisions | version 1; 0 automatic revisions; 1 approved review |
| Grounding | 9 fully grounded claims; 6 low-confidence claims used with qualification; 0 invalid claim IDs |
| Safety | 0 unsupported factual statements used; 0 conflicting claims used; 0 important claims omitted |
| Quality | overall 81.99; hook 90; pacing 95.94; curiosity 100; clarity 84; repetition 77.94; AI-cliché safety 100; factual safety 28 |
| Idempotency | Duplicate enqueue reused the same job; no duplicate section/version rows |
| Production API | `COMPLETE`, 1,698 words, 703 seconds, 9 sections; warnings correctly report 6 low-confidence and 0 unsupported/conflicting usage |

The factual-safety score is deliberately conservative: six live-research claims had confidence below 60 and were narrated with qualified “Evidence suggests” language. They are not counted as unsupported statements.

## Model routing record

- Sol: architecture, grounding semantics, normalized quality scoring, revision/state review, isolated validation, Boeing smoke, and final audit.
- Terra: script/domain/database/provider implementation plus worker/dashboard integration.
- Luna: expanded fixtures, tests, documentation scaffolding, and low-risk cleanup.
- Escalation: no model-capability escalation. Environment permission escalation was used only for dependency/process execution in the isolated validation copy.

## Intentional limitations

- The default writer/reviewer is deterministic and local, suitable for repeatable pipeline validation; it is not presented as final editorial prose.
- Low-confidence live claims remain visible and qualified rather than silently promoted to verified facts.
- SQLite remains the local single-worker persistence target.
- Storyboard, assets, voice, rendering, QC, thumbnail, metadata, publishing, and analytics are deferred.

## Milestone boundary

No Milestone 4 implementation was started. The approved M3 script and all grounded section/claim links are persisted for the next authorized milestone.
