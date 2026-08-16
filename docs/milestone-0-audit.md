# Milestone 0 audit — Foundation & Architecture

Audit date: 2026-08-15  
Reference: [`docs/master-spec.md`](master-spec.md) and accepted ADRs in [`docs/adr`](adr)

## Result

Milestone 0 is implemented and the repository is locally verifiable. The foundation is ready for review before Milestone 1. No Milestone 1 feature has been started.

## Requirements checklist and evidence

| Master spec requirement | Status | Evidence |
| --- | --- | --- |
| Repository structure and runtime boundaries | PASS | `apps/dashboard`, `apps/worker`, and the package boundaries under `packages/`; ADR 0001 |
| Environment configuration | PASS | `packages/config/src/index.ts`, `.env.example`; validated defaults for `FREE_MODE`, SQLite, worker lease/poll settings |
| Local-first database and schema | PASS | `packages/database/src/index.ts`; idempotent migrations, SQLite WAL/foreign keys/busy timeout, repository interfaces, placeholder tables for planned entities; ADR 0002 |
| Core project state model | PASS | `packages/domain/src/index.ts`; explicit `VideoProjectStatus` values and transition graph |
| Optimistic concurrency and transition history | PASS | `SqliteDatabase.transitionProject`; expected-version check and atomic project/activity-log transaction |
| Retryable job foundation | PASS | `PipelineJob`, leases, bounded attempts, retry/recovery, resume and cancel in `packages/database`; `Worker` in `packages/pipeline` |
| Idempotency | PASS | Unique `pipeline_jobs.idempotency_key` and deduplicating `createJob`; covered by database integration test |
| Provider interfaces | PASS | `packages/providers/src/index.ts`; LLM, search, stock, image, video, TTS, music, YouTube, and analytics contracts |
| FREE MODE cost boundary | PASS | `ProviderPolicyGate` blocks `PAID_PROVIDER_BLOCKED` before provider invocation; free/local usage is recordable; ADR 0004 |
| Logging and error model | PASS | `packages/observability/src/index.ts`, shared `FactoryError` subclasses, and human-readable project activity logs |
| Basic dashboard shell | PASS | Next.js home page and `/api/projects`; local channel seed, project list, and empty project creation in `IDEA` |
| Automated tests | PASS | 4 test files, 10 tests passing; domain transition, SQLite persistence, provider contract, and worker integration coverage |
| README and setup instructions | PASS | [`README.md`](../README.md) covers prerequisites, zero-cost setup, environment, database, dev commands, architecture, FREE MODE, and limitations |
| Real AI/video generation excluded from M0 | PASS | No external provider implementation, asset retrieval, TTS, renderer, or YouTube integration is wired |

## Verification evidence

Executed from the repository root:

```text
pnpm test       -> 4 test files passed, 10 tests passed
pnpm typecheck  -> all 10 scoped workspace projects passed
pnpm lint       -> passed with --max-warnings=0
pnpm build      -> dashboard and worker production builds passed
```

Production HTTP smoke verification also returned `200` for the dashboard, created an empty project through `POST /api/projects` in `IDEA`, and returned it through `GET /api/projects`. The temporary smoke database was removed afterwards.

The test suite specifically exercises valid and invalid project transitions, stale project versions, job retry bounds and resume, cancellation metadata, job idempotency, lease-backed worker completion, paid-provider blocking before invocation, and zero-cost usage recording.

## Open risks and intentional limitations

- The current database adapter is SQLite and intended for one local worker. PostgreSQL, row-level locking, multi-worker contention tests, and deployment backup/restore are still required before production scale.
- The schema includes placeholder tables for the future domain entities, but typed repositories and business workflows for those entities do not exist yet.
- The worker has durable job execution machinery but no research, script, asset, TTS, render, QC, or upload handlers. A job with no registered stage handler fails by design.
- `FREE_MODE=true` is enforced. Paid-mode approval/estimate UX and real external provider adapters are future work; do not treat `FREE_MODE=false` as production authorization for spending.
- The dashboard/API has no authentication, authorization, CSRF protection, or automated browser E2E suite. It is a local development shell only.
- The worker process reads process environment variables; use shell exports for worker-specific settings when the shell does not load `.env` automatically.
- Cost display is currently the zero-cost shell value; usage records are the persistence seam for later per-project cost totals.

## Explicitly deferred beyond Milestone 0

Topic ideation and scoring; research and source/claim integrity workflows; script writing/review; storyboard generation; asset search/cache/provenance; voiceover; programmatic rendering, subtitles, music, SFX, maps, and charts; thumbnail and metadata factories; automated QC; review/regeneration workflows; YouTube OAuth/upload/publish; analytics feedback; Shorts; multi-channel orchestration; PostgreSQL deployment; and production security/observability hardening.

The next authorized milestone is Milestone 1 — Topic Discovery & Idea Engine. This audit does not start it.
