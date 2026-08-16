# Milestone 4 audit — Storyboard Engine

Audit date: 2026-08-15  
Status: **PASS — implemented and operationally validated**

References: `docs/master-spec.md`, `docs/model-routing.md`, `docs/milestone-3-audit.md`, and `docs/milestone-4-test-matrix.md`.

## Milestone boundary

M4 converts an approved persisted script into renderer-ready structured scene plans. The project transitions `SCRIPT_REVIEW → STORYBOARDING` and remains `STORYBOARDING` after completion. It does not enter `GENERATING_ASSETS`; no M5 asset acquisition, generation, cache, or licensing implementation was started.

## Architecture and behavior

| Requirement | Status | Evidence |
| --- | --- | --- |
| Scene contract | `PASS` | Scene persistence includes project/script/section IDs, scene number, exact narration, cumulative timing, visual intent/type/description, queries/prompts, on-screen text, motion/transition, chart/map/document specs, claim IDs, 1–3 asset priority, and fallback type. |
| Lossless segmentation | `PASS` | Segmentation cuts only at existing whitespace boundaries, rebalances short tails, preserves section order, and reconstructs `script.fullText` byte-for-byte. |
| Timeline | `PASS` | Duration is derived from actual scene narration at configurable WPM; starts/ends are cumulative and TTS can replace estimates later without changing scene identity. |
| Visual planning | `PASS` | Twelve visual types are validated. The local planner uses stock/B-roll/image, map, chart, document, infographic, kinetic text, and icon plans with a three-scene recent-type exclusion. |
| Queries and prompts | `PASS` | Stock scenes receive 2–3 short provider-friendly queries; AI image/video prompt fields exist but no AI request is required or made. |
| Fallback | `PASS` | Every visual type has a renderer-safe fallback; persisted scenes are validated before commit. |
| Claim grounding | `PASS` | Scene claim IDs must belong to the same project/topic/script section. On-screen/chart numeric tokens must match persisted `extractedNumbers`; chart source claim IDs must be attached to the scene. |
| QC and scoring | `PASS` | Long/short scenes, missing intent/fallback, repetition, unsupported facts, timeline/coverage errors, numbering and visual type problems feed normalized diversity/relevance/pacing/grounding/feasibility/coverage/overall scores. Any QC `ERROR` forces `NEEDS_REVIEW`. |
| Persistence/job safety | `PASS` | Storyboard, scenes, and warnings commit in one SQLite transaction. Jobs are idempotent, lease/retry safe, and successful reuse creates no duplicate scenes. |
| Dashboard | `PASS` | Generate Storyboard, polling/reload, duration/count/average/score/distribution/warnings and a scene timeline/list are implemented. |
| FREE_MODE | `PASS` | Worker registers only the `LOCAL` deterministic planner behind `ProviderPolicyGate`; paid-provider tests prove zero calls before rejection. |

## Automated validation

Validation ran in `work/m4-validation`; the root dependency tree and user processes were not modified.

```text
pnpm install --frozen-lockfile --offline -> PASS (373 lock entries, 15 projects, 0 downloads)
pnpm lint                              -> PASS (0 warnings)
pnpm typecheck                         -> PASS (14 workspace projects)
pnpm test                              -> PASS (10 files, 52 tests)
pnpm build                             -> PASS (worker + Next.js dashboard)
Compiled worker runtime                -> PASS (FREE_MODE, 3–10 second config, clean shutdown)
Dashboard storyboard route            -> PASS (HTTP-equivalent direct invocation, status 200)
```

Starting the production dashboard server itself was rejected by the environment safety reviewer because Next could bind to the LAN and expose unauthenticated project APIs. No bypass was attempted. The production build passed, and the storyboard route was invoked directly in-process against the persistent database without opening a network port.

## Boeing M3 → M4 smoke

Input: `data/milestone-3-boeing.db`  
Persistent M5 handoff: `data/milestone-4-boeing.db`  
Topic: “Why the Boeing 737 MAX Was Grounded Worldwide”

| Metric | Result |
| --- | --- |
| Project / job / storyboard | `STORYBOARDING` / `SUCCEEDED` / `COMPLETE` |
| Provider / external cost | `deterministic-local-storyboard` (`LOCAL`) / `$0` |
| Scenes | 96, ordered 1–96, no duplicate rows after reuse |
| Timing | 702.62 seconds total; 7.32 seconds average; 0.054% from the 703-second script estimate |
| Narration | Exact byte-for-byte reconstruction; no loss or duplication |
| Timeline | 0 gaps; 0 overlaps |
| Scene pacing | One warning: scene 36 is 10.34 seconds; no pacing error |
| Fallback/search | 100% fallback coverage; every stock/B-roll scene has at least two queries |
| Grounding | 0 unsupported visual facts; 0 independently detected unsupported numeric displays |
| Repetition | 0 repetition warnings after deterministic cadence resolution |
| AI requests | 0 AI image; 0 AI video |
| Quality | diversity 100; relevance 100; pacing 99.27; grounding 100; feasibility 100; coverage 100; overall 99.87 |

### Visual type distribution

| Type | Count |
| --- | ---: |
| STOCK_VIDEO | 17 |
| STOCK_IMAGE | 11 |
| B_ROLL | 18 |
| MAP | 1 |
| CHART | 8 |
| DOCUMENT | 4 |
| INFOGRAPHIC | 15 |
| KINETIC_TEXT | 6 |
| ICON_ANIMATION | 16 |
| AI_IMAGE | 0 |
| AI_VIDEO | 0 |
| SCREENSHOT | 0 |

## Model routing

- Sol: architecture, exact narration/timeline audit, visual diversity cadence, grounding/QC review, isolated validation, Boeing smoke, and completion audit.
- Terra: storyboard core/persistence/provider/job/worker and dashboard/API implementation.
- Luna: fixtures, negative tests, config tests, README/environment/documentation cleanup.
- No model-capability escalation occurred. Process permission escalation was used only for isolated local dependency/process execution.

## Open risks

- The deterministic planner creates strong structured plans, not editorially curated footage choices; M5 must rank real assets for relevance, license, quality, orientation, and duplicates.
- The Boeing handoff retains one 10.34-second pacing warning, intentionally non-blocking under the approximate 3–10 second target.
- M3 live-source text can include extraction noise; M5 should prefer official source excerpts and avoid inventing document headlines or fake screenshots.
- Map/chart/document specs are plans only; renderer layout and actual TTS resynchronization remain later milestones.
- Dashboard routes are unauthenticated local-development surfaces and should not be exposed to a network before authentication/deployment hardening.

## Exit decision

Milestone 4 is complete and the persisted Boeing storyboard is ready for an explicitly authorized Milestone 5. Milestone 5 was not started.
