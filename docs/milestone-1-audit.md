# Milestone 1 audit — Topic Discovery & Idea Engine

Audit date: 2026-08-15  
References: [`docs/master-spec.md`](master-spec.md), [`docs/milestone-0-audit.md`](milestone-0-audit.md), and the Milestone 1 implementation under `packages/ideation`, `apps/dashboard`, and `apps/worker`.

## Result

Milestone 1 is implemented and locally verifiable within its authorized scope. The Idea Engine generates 1–50 deterministic local candidates, scores them with configurable weights, detects duplicate risk, persists durable jobs and candidates, and exposes dashboard actions. No Milestone 2 feature was started.

## Scope and evidence checklist

| Requested Milestone 1 scope | Status | Evidence |
| --- | --- | --- |
| Topic candidate generator | PASS | `DeterministicTopicGenerator` generates strategy-aligned candidates with titles, alternate titles, pillar, angle, hook, audience, scores, rationale, and research difficulty. |
| Default channel mix | PASS | The default 20-candidate plan produces 7 Hidden Business Models, 5 Global Systems, 5 Corporate Mystery, and 3 Weird Economics candidates. |
| Configurable 100-point scoring | PASS | `packages/config/src/index.ts` loads the seven `TOPIC_WEIGHT_*` variables; defaults are 25/20/15/15/10/10/5 and scoring normalizes by the configured total. |
| Duplicate idea detection | PASS | Normalized title equality, token/bigram overlap, and pillar/angle matching produce persisted similarity and penalty values. |
| Generate Ideas dashboard flow | PASS | The dashboard offers 5/10/20/30/50 choices, defaults to 20, queues a job, polls its status, and renders scored candidate cards with a top recommendation. |
| Candidate actions and API | PASS | `Approve`, `Reject`, and `Regenerate` are wired to `/api/topics/:candidateId`; regeneration supersedes the old candidate and queues a one-candidate job. |
| Durable worker path | PASS | The worker registers the topic handler, claims leases, persists candidates, records activity, and supports idempotent batch requests. |
| Free/local boundary | PASS | The generator is local and the existing `ProviderPolicyGate` remains in the path; no paid provider or external API is called. |
| Milestone boundary | PASS | Research and all downstream pipeline stages remain deferred; no Milestone 2 implementation was added. |

## Verification evidence

Recorded Milestone 1 verification:

```text
pnpm test       -> 5 test files passed, 19 tests passed
pnpm typecheck  -> passed
pnpm lint       -> passed with --max-warnings=0
pnpm build      -> dashboard and worker production builds passed
```

The five test files are the existing domain state-machine, database integration, provider contract, worker integration, and ideation suites. The HTTP smoke run returned `200` for the dashboard, generated 20 candidates, and confirmed the expected 7/5/5/3 pillar distribution. Approve, reject, and regenerate all completed successfully through the candidate API. A worker runtime check confirmed that the queued topic-generation job was claimed and completed with persisted candidates and activity records.

## Model routing and execution notes

| Role | Responsibility |
| --- | --- |
| Sol | Orchestration, audit, and runtime debugging |
| Terra | Core implementation and dashboard |
| Luna | Types, lint, and documentation |

No escalation was used. An unexpected credit-increasing operational problem occurred when the user's running development server held a native SQLite `node_modules` lock; verification therefore required an isolated work mirror. Root install should be completed after the user's development server is stopped so the native SQLite dependency can be installed or rebuilt in the root workspace.

## Open risks and intentional limitations

- The generator is deterministic and local; it is a safe zero-cost seam, not yet an LLM-backed idea source.
- The worker is mandatory for queued generation. If it is stopped, jobs remain queued until a worker resumes them.
- SQLite remains a local single-worker adapter. Native module locks can interrupt installs or runtime checks while another local server is active.
- The dashboard has no authentication, authorization, CSRF protection, or browser E2E suite and should be treated as a local development shell.
- Duplicate detection is heuristic and title/angle based; it is not semantic research against published YouTube catalogs.
- Candidate approval records a topic on the project but does not transition the project into research or any later production stage.
- Cost display remains the zero-cost shell value and no paid-mode approval/estimate UX exists.

## Explicitly deferred beyond Milestone 1

Research sources and claims; fact checking; script and script review; storyboard; asset search and provenance; voiceover; rendering; subtitles, music, and SFX; thumbnails; metadata; QC; review video playback; YouTube upload/publish; analytics feedback; Shorts; multi-channel orchestration; PostgreSQL deployment; and production security hardening.

The next authorized milestone is Milestone 2 — Research Engine. This audit does not start it.
