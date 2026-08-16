# Documentary Factory

Milestone 4 of an automated, faceless documentary production system is implemented and operationally validated. The local-first pipeline now creates topics, performs fixture-backed or public-web research, writes a grounded script, and converts an approved script into a timed, renderer-ready storyboard without a paid provider. Full build, test, worker, dashboard-route, and Boeing handoff evidence is recorded in the M4 audit.

## Prerequisites

- Node.js 24 or newer
- pnpm 11 (`corepack enable` can be used to activate the version declared by the repository)
- Git
- Windows, macOS, or Linux

Docker, PostgreSQL, FFmpeg, external API keys, and a paid provider are not required for Milestones 0–4's local path. SQLite is embedded through `better-sqlite3`.

## Zero-cost local setup

From the repository root:

```sh
pnpm install
pnpm db:migrate
pnpm db:seed
```

No environment file is required for the default local setup. The built-in configuration defaults to `FREE_MODE=true` and a file-backed SQLite database. Keep the mode enabled while developing: the provider policy gate rejects every `PAID` provider before invocation.

`.env.example` is a reference for optional overrides. Command-line tools and the worker read process environment variables; Next.js also reads `apps/dashboard/.env.local`. Export worker overrides in the launching shell. The important variables are:

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | Runtime environment (`development`, `test`, or `production`) |
| `FREE_MODE` | `true` | Blocks paid provider calls when true |
| `RESEARCH_MODE` | `FIXTURE` | `FIXTURE` uses deterministic local evidence; `LIVE` uses keyless DuckDuckGo HTML discovery and bounded public HTTP fetching |
| `DATABASE_URL` | `file:../../data/documentary-factory.db` in `.env.example` | SQLite URL/path |
| `LOG_LEVEL` | `info` | Worker log level |
| `WORKER_ID` | `local-worker` | Worker lease owner |
| `JOB_POLL_INTERVAL_MS` | `1000` | Worker polling interval |
| `JOB_LEASE_DURATION_MS` | `30000` | Job lease duration |
| `TOPIC_WEIGHT_VIRAL` | `25` | Viral-potential score weight |
| `TOPIC_WEIGHT_CURIOSITY` | `20` | Curiosity score weight |
| `TOPIC_WEIGHT_AUDIENCE` | `15` | Audience-size score weight |
| `TOPIC_WEIGHT_EVERGREEN` | `15` | Evergreen score weight |
| `TOPIC_WEIGHT_VISUAL` | `10` | Visual-potential score weight |
| `TOPIC_WEIGHT_BUSINESS` | `10` | Business-value score weight |
| `TOPIC_WEIGHT_COMPETITION` | `5` | Competition-risk weight (lower risk scores better) |
| `SCRIPT_WORDS_PER_MINUTE` | `145` | Script duration conversion rate |
| `SCRIPT_TARGET_DURATION_MINUTES` | `10` | Target script duration |
| `SCRIPT_MAX_AUTOMATIC_REVISIONS` | `2` | Maximum reviewer-driven revisions (0–5) |
| `SCRIPT_WEIGHT_HOOK` | `20` | Hook quality weight |
| `SCRIPT_WEIGHT_PACING` | `15` | Pacing quality weight |
| `SCRIPT_WEIGHT_CURIOSITY` | `15` | Curiosity quality weight |
| `SCRIPT_WEIGHT_CLARITY` | `15` | Clarity quality weight |
| `SCRIPT_WEIGHT_REPETITION` | `10` | Repetition quality weight |
| `SCRIPT_WEIGHT_AI_CLICHE` | `10` | AI-cliché quality weight |
| `SCRIPT_WEIGHT_FACTUAL_RISK` | `15` | Factual-risk quality weight |
| `STORYBOARD_MIN_SCENE_SECONDS` | `3` | Approximate minimum scene duration |
| `STORYBOARD_MAX_SCENE_SECONDS` | `10` | Approximate maximum scene duration; complex visual plans may warn and remain longer |
| `STORYBOARD_TIMELINE_TOLERANCE_PERCENT` | `3` | Allowed difference from the approved script estimate |
| `STORYBOARD_QUALITY_THRESHOLD` | `75` | Minimum overall score for `COMPLETE` when no QC error exists |
| `STORYBOARD_WEIGHT_DIVERSITY` | `20` | Visual-diversity score weight |
| `STORYBOARD_WEIGHT_RELEVANCE` | `18` | Visual-relevance score weight |
| `STORYBOARD_WEIGHT_PACING` | `18` | Scene-pacing score weight |
| `STORYBOARD_WEIGHT_GROUNDING` | `18` | Claim-grounding score weight |
| `STORYBOARD_WEIGHT_FEASIBILITY` | `13` | Asset-feasibility score weight |
| `STORYBOARD_WEIGHT_COVERAGE` | `13` | Narration/timeline coverage score weight |
| `ASSET_MINIMUM_SCORE` | `70` | Planned minimum accepted candidate score |
| `ASSET_CACHE_DIRECTORY` | `data/assets` | Local asset cache root |
| `ASSET_MAX_DOWNLOAD_BYTES` | `50000000` | Maximum downloaded asset size |
| `ASSET_TIMEOUT_MS` | `15000` | Public asset request timeout |
| `ASSET_MAX_REDIRECTS` | `3` | Maximum safe asset redirects |

Relative SQLite paths are resolved from each application's working directory. The default `file:../../data/documentary-factory.db` points both applications to the repository-level `data` directory.

## Run the dashboard and worker

Run both processes in parallel:

```sh
pnpm dev
```

The dashboard is available at <http://localhost:3000>. It seeds the default channel on first access, lists projects, and creates an empty project in `IDEA`. The worker continuously polls the same database and registers topic generation, research, script, and storyboard handlers. Research uses the deterministic fixture in `FIXTURE` mode or the bounded public-web provider in `LIVE` mode; script and storyboard planning remain deterministic and local.

The worker is required for idea generation: the dashboard queues a durable job, while the worker claims it, runs the local generator, persists candidates, and records activity. Keep both processes running while using the Idea Engine. Run either process separately when needed:

```sh
pnpm dev:dashboard
pnpm dev:worker
```

## Idea Engine (Milestone 1)

1. Start the dashboard and worker with `pnpm dev`.
2. Open <http://localhost:3000>, create or select a project, and open the **Idea engine** section.
3. Click **Generate ideas**. The dashboard defaults to 20 candidates and offers 5, 10, 20, 30, or 50; the API accepts 1–50.
4. Wait for the job status to become `succeeded`. The cards show the title, content pillar, angle, hook, score, score dimensions, and duplicate warning where applicable.
5. Use **Approve**, **Reject**, or **Regenerate** on a generated candidate. The highest-scoring generated candidate is marked **Recommended**.

The local generator follows the channel mix of 35% Hidden Business Models, 25% Global Systems, 25% Corporate Mystery, and 15% Weird Economics for the default 20-candidate batch. It is deterministic and local, so this flow does not create provider charges. Scoring uses configurable weights (viral potential, curiosity, audience size, evergreen potential, visual potential, business value, and competition risk); the defaults are listed in the environment table above.

The HTTP surface is:

- `POST /api/projects/:projectId/topics` queues generation and returns a job summary.
- `GET /api/projects/:projectId/topics` lists candidates ordered by overall score.
- `POST /api/topics/:candidateId` with `{ "action": "approve" | "reject" | "regenerate" }` applies a candidate action. Regeneration supersedes the current candidate and queues a one-candidate job.

Duplicate detection compares normalized titles, token/bigram overlap, and matching content pillar plus angle. Similarity penalties are persisted on the candidate and lower its overall score; the dashboard surfaces the similarity and penalty.

## Research Engine (Milestone 2)

After approving a topic, the dashboard exposes **Start research** for that project. The research package builds a query plan, ranks sources by credibility, persists source provenance and claim-to-source links, extracts numbers, creates a structured research brief, and records warnings for unsupported, conflicting, low-credibility, or incomplete evidence. The research panel shows the brief, sources, claims, confidence, provenance, and verification warnings.

The HTTP surface is:

- `POST /api/projects/:projectId/research` queues research for the approved topic.
- `GET /api/projects/:projectId/research` returns the project topic, brief, sources, claims, links, and warnings.

`RESEARCH_MODE=FIXTURE` (the default) uses `DeterministicFixtureResearchProvider` and clearly marks its evidence as local, unverified fixture data. `RESEARCH_MODE=LIVE` uses the keyless, unofficial DuckDuckGo HTML adapter for discovery, `SafeHttpSourceFetcher` for bounded public HTTP retrieval, and `HtmlSourceParser` for basic HTML/text extraction. LIVE mode never substitutes fixture data: a quality target miss is recorded as `PARTIAL` with failure diagnostics, while no usable source or provider failure is recorded as `FAILED` with an explicit diagnostic. The keyless DuckDuckGo HTML endpoint is an unstable adapter subject to network, rate-limit, and markup changes; live mode is not a guarantee of complete or publication-ready research. Milestone 2 evidence is in [`docs/milestone-2-audit.md`](docs/milestone-2-audit.md); Milestone 3 evidence is in [`docs/milestone-3-audit.md`](docs/milestone-3-audit.md).

## Script Engine (Milestone 3)

After research reaches `RESEARCH_COMPLETE`, the dashboard exposes **Generate script**. The worker uses the deterministic local script fixture by default, creates a nine-part documentary draft from the research brief, keeps factual claim coverage linked to persisted research claims, calculates hook/pacing/curiosity/clarity/repetition/AI-cliché/factual-risk scores, and stores structured reviewer findings. Reviewer-driven revisions are bounded by `SCRIPT_MAX_AUTOMATIC_REVISIONS` (default `2`), with each revision and review retained in the database.

The HTTP surface is:

- `POST /api/projects/:projectId/script` queues script generation after completed research.
- `GET /api/projects/:projectId/script` returns the current draft, sections, quality metrics, claim-support IDs, warnings, and job status.

The current writer and reviewer are local deterministic fixtures; no paid LLM call is made. Script generation produces the approved input for the Storyboard Engine. Asset acquisition, voice, rendering, QC, thumbnail, metadata, and YouTube stages remain deferred.

## Database commands

```sh
pnpm db:migrate
pnpm db:seed
```

Migrations are idempotent. Seed creates the default “Cinematic Business Mystery” channel only when no channel exists. The database stores channels, projects, activity logs, pipeline jobs, usage records, and placeholder tables for later milestone entities.

## Verification commands

```sh
pnpm test          # unit, integration, and provider contract tests
pnpm typecheck     # all workspace packages and apps
pnpm lint          # repository lint
pnpm build         # dashboard and worker production builds
pnpm check         # lint + typecheck + test + build
```

## Architecture map

```text
apps/dashboard  -> Next.js review/control surface and /api/projects
apps/worker     -> long-running poller and job execution boundary

packages/domain        -> project/job entities and explicit project state graph
packages/database      -> SQLite schema, migrations, repositories, transactions
packages/providers     -> provider interfaces, fake/disabled providers, policy gate
packages/pipeline      -> JobService, worker leases, retry and handler dispatch
packages/config        -> validated environment configuration
packages/observability -> structured logger
packages/shared        -> errors, IDs, timestamps, metadata and shared types
packages/testkit       -> test support boundary for future fixtures
packages/research      -> fixture/live source, claim, provenance, evidence, warning, and research-brief workflow
packages/script        -> deterministic script drafting, quality analysis, review, and bounded revision workflow
packages/storyboard    -> validated script-to-scene segmentation, timing, visual intent, grounding, fallback, and QC workflow
packages/assets        -> candidate search/ranking, license checks, safe download/cache, programmatic assets, and fallbacks (M5)
packages/voiceover     -> local TTS, spoken normalization, durable segments, PCM assembly, measured timing, synchronization, and QC (M6)
```

The dashboard and worker compose package contracts; business state rules stay in the domain/database/pipeline packages. `VideoProject.status` is editorial state, while `PipelineJob` is retryable execution state. Project transitions use optimistic versions and append an activity log in the same SQLite transaction. Jobs use idempotency keys, leases, bounded attempts, retry, resume, and cancel operations.

## FREE_MODE and provider policy

Every provider descriptor declares `FREE`, `LOCAL`, or `PAID`. `ProviderPolicyGate` checks enabled status and the global free-mode policy before invoking a provider. In free mode, a paid provider fails with `PAID_PROVIDER_BLOCKED` and its implementation is not called. Successful free/local calls can record zero-cost usage for the project. Milestones 1–4 use local deterministic providers or free public-web adapters; no external paid provider is configured. Nested live search, fetch, and parser calls pass through the same policy gate. `FakeProvider`, `DisabledProvider`, and local fixture providers support tests and composition.

## Current limitations

Milestone 4 produces structured visual plans, Milestone 5 adds the Asset Factory, and Milestone 6 adds local automated voiceover with real audio timing. Rendering, production QC, thumbnail, metadata, and YouTube stages remain future work. The worker must remain online to drain queued work. SQLite is suitable for local single-worker use; PostgreSQL, multi-worker contention, authentication, and deployment hardening remain future work. M6 has a persistent 96-scene Boeing handoff with a 12:37 local narration, 100% coverage, zero timeline gaps/overlaps, zero failed audio segments, and $0 external cost. See the M5 and M6 audits for exact validation and environment notes.

## Storyboard Engine (Milestone 4)

After an approved script review, click **Generate storyboard**. The worker segments narration losslessly, estimates a continuous 145 WPM timeline, assigns visually varied plans, attaches claim-grounded chart/on-screen data, creates stock queries and programmatic specs, applies deterministic fallbacks, and persists QC warnings and normalized quality scores.

The HTTP surface is:

- `POST /api/projects/:projectId/storyboard` queues generation for the approved current script.
- `GET /api/projects/:projectId/storyboard` returns job state, storyboard metrics, visual distribution, ordered scene cards, and QC warnings.

The completed Boeing handoff is stored at `data/milestone-4-boeing.db`. Asset search/cache, real image/video generation, voiceover, rendering, production QC, thumbnail, metadata, and publishing remain deferred to later authorized milestones.

## Asset Factory (Milestone 5)

After the storyboard reaches `COMPLETE`, click **Acquire assets**. The worker ranks provider candidates by semantic relevance, resolution/aspect, duration, license compatibility, visual quality, and duplicate penalty. Programmatic visuals and primary-document references are rendered locally; eligible stock candidates are downloaded through bounded public URL, MIME, and file-signature checks. When no safe candidate is accepted, the fallback chain produces a renderer-ready local asset and records the reason in the scene checkpoint.

The HTTP surface is:

- `POST /api/projects/:projectId/assets` queues acquisition for a complete storyboard.
- `GET /api/projects/:projectId/assets` returns scene checkpoints, selected assets, fallback reasons, license/attribution metadata, and progress.

The default Wikimedia Commons adapter is free and remains behind `ProviderPolicyGate`; `FREE_MODE=true` blocks paid asset providers before invocation. M5 evidence and the rerun validation record are in [`docs/milestone-5-audit.md`](docs/milestone-5-audit.md), with the test contract in [`docs/milestone-5-test-matrix.md`](docs/milestone-5-test-matrix.md).

## Automated Voiceover (Milestone 6)

After all scene assets are ready, click **Generate voiceover**. The worker normalizes English numbers, dates, money, aircraft model names, and acronyms without modifying the approved script; applies the pronunciation dictionary; groups complete scene narration into durable segments; synthesizes each segment with local Windows SAPI; concatenates measured PCM WAV audio; and persists sentence, section, and 96-scene timings. Matching segment audio is reused on recovery.

- `POST /api/projects/:projectId/voiceover` queues the idempotent local narration job.
- `GET /api/projects/:projectId/voiceover` returns track, segment, timing, QC, cost, and pronunciation state.
- `GET /api/projects/:projectId/voiceover/audio` serves the scoped final WAV with HTTP Range playback.

The Boeing M7-ready handoff is `data/milestone-6-boeing.db`; its final audio is under `data/voiceover/<projectId>/narration.wav`. M6 evidence is in [`docs/milestone-6-audit.md`](docs/milestone-6-audit.md) and [`docs/milestone-6-test-matrix.md`](docs/milestone-6-test-matrix.md). M7 was not started.

See [`docs/master-spec.md`](docs/master-spec.md), the accepted decisions in [`docs/adr`](docs/adr), the milestone audits, and the validation matrices through [`docs/milestone-6-audit.md`](docs/milestone-6-audit.md).
