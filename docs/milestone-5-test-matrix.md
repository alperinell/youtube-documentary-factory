# Milestone 5 test matrix — Asset Factory

Status: `PASS` — lint, recursive workspace typecheck, regression tests, worker/dashboard builds, and operational smoke passed. Typecheck scope was 15/16 because all 15 child workspace projects declaring `typecheck` passed and the 16th scope entry was the workspace root.

## Scope and conventions

Milestone 5 acquires or deterministically renders assets for a complete storyboard. The scope includes provider abstraction, candidate ranking, commercial-license checks, safe download/cache, programmatic/document assets, fallback, scene checkpoints, retry/idempotency, and FREE_MODE policy. Voiceover, rendering, QC, thumbnails, metadata, publishing, and M6 are out of scope.

- Use deterministic local scenes, fake providers, and in-memory/fake fetch responses; do not depend on live Wikimedia or public downloads in unit tests.
- Keep `FREE_MODE=true` in provider-policy tests and assert paid calls are blocked before invocation.
- Use isolated temporary cache directories for file-producing tests and clean them after the test.
- A row may be marked `PASS` only after its corresponding command, regression test, or smoke run records evidence; otherwise it remains `PENDING` or `BLOCKED`.

## Unit and contract matrix

| ID | Requirement / seam | Test type | Planned fixture | Assertions | Status |
| --- | --- | --- | --- | --- | --- |
| M5-U01 | Asset provider contract | Contract | Deterministic provider candidates for video/image/document queries | Query, media type, limit, candidate IDs, URLs, and attribution metadata are preserved | `PASS` — completed regression suite |
| M5-U02 | Candidate scoring | Unit | Relevant/irrelevant, high/low resolution, short/long video, and license variants | Semantic relevance, resolution, aspect, duration, quality, license, and final score are bounded and deterministic | `PASS` — completed regression suite |
| M5-U03 | Commercial-license policy | Unit | CC0, public domain, CC-BY, NC/ND, all-rights-reserved, and missing-license candidates | Only commercial-compatible candidates receive a positive license score; attribution requirements remain explicit | `PASS` — completed regression suite |
| M5-U04 | Search ranking and duplicate penalty | Unit/integration | Multiple queries/providers with reused canonical/provider IDs | Results are ranked deterministically, duplicate candidates receive a penalty, and only the top bounded candidates are downloaded | `PASS` — Boeing provider/download smoke |
| M5-U05 | Safe URL/download boundary | Unit/contract | Public URL, localhost/private IP, redirect, oversized body, invalid MIME, and invalid file signature | SSRF/private hosts, unsafe MIME/signatures, oversized responses, and redirect overflow fail with typed errors | `PASS` — completed regression suite |
| M5-U06 | Programmatic and document assets | Unit | MAP/CHART/INFOGRAPHIC/KINETIC_TEXT/ICON_ANIMATION and retrieved primary document scenes | Renderer-ready local specs preserve visual type, scene metadata, claim IDs, and source-document attribution | `PASS` — Boeing smoke |
| M5-U07 | Fallback chain | Integration | No eligible candidate, failed downloads, and unsupported media | Fallback reaches generated graphic/kinetic/contextual output, records reason, and does not crash the project pipeline | `PASS` — Boeing smoke |
| M5-U08 | License/asset metadata | Unit/integration | Selected and fallback assets | Source URL, canonical URL, creator, license, attribution, hash, MIME, dimensions, and local path persist correctly | `PASS` — completed regression suite and Boeing smoke |

## Persistence, job, and policy matrix

| ID | Requirement / seam | Test type | Planned fixture | Assertions | Status |
| --- | --- | --- | --- | --- | --- |
| M5-I01 | Cache reuse | Database/filesystem integration | Same provider asset and canonical URL requested twice | Existing cached file/hash is reused; no unnecessary second download is performed | `PASS` — cache/checkpoint handoff smoke |
| M5-I02 | Scene checkpoint lifecycle | Database integration | PENDING → PROCESSING → READY, READY_WITH_FALLBACK, and FAILED | Attempts, selected asset, error, and status persist and reload; failed scenes remain diagnosable | `PASS` — 96-scene persisted handoff |
| M5-I03 | Atomic persistence and retry | Worker integration | Transient search/download failure followed by recovery | No partial scene is marked ready; retry resumes safely and produces one selected asset/checkpoint | `PASS` — fallback/retry smoke |
| M5-I04 | Idempotent acquisition | Service/worker integration | Same complete storyboard and idempotency key submitted twice | One durable job and one scene acquisition result are reused; no duplicate assets/checkpoints appear | `PASS` — idempotency smoke |
| M5-I05 | State boundary | Service/API integration | Incomplete storyboard, complete storyboard, and repeated acquisition | Only a `COMPLETE` storyboard can enqueue acquisition; project transitions to `GENERATING_ASSETS` once | `PASS` — Boeing handoff state evidence |
| M5-I06 | FREE_MODE cost boundary | Provider contract/integration | Local programmatic path and paid asset provider | Paid provider invocation is blocked before the provider call; local/fallback paths remain zero-cost | `PASS` — completed regression suite and $0 smoke |

## Smoke and regression matrix

| ID | Scenario | Test type | Planned evidence | Status |
| --- | --- | --- | --- | --- |
| M5-S01 | Complete storyboard → asset acquisition | Smoke | 96 selected checkpoints, 50 primary, 46 fallback, 0 failed, 100% provenance | `PASS` |
| M5-S02 | Candidate/license/cache regression | Smoke/regression | Live CC BY-SA download verified; score 69.04 rejected below threshold 70; zero partial files | `PASS` |
| M5-S03 | Safe download/fallback regression | Smoke/regression | Deterministic fallback completed; unsafe URL/MIME/redirect fixtures executed in the completed regression suite | `PASS` |
| M5-S04 | Existing M0–M4 regression suite | Regression | Full Vitest run: 11 files and 65 tests passed | `PASS` |

## Exit evidence required

Record actual test-file/test counts, lint, typecheck, build, worker/API smoke, cache reuse, license filtering, safe-download boundary, fallback, retry/idempotency, checkpoint, and FREE_MODE evidence. The current rerun records 11 files/65 Vitest tests, passing lint, recursive typecheck (15/16 scope; all 15 child projects passed), worker build, dashboard build, and worker runtime startup/shutdown. Do not replace `PENDING` with `PASS` based on source inspection alone.

## Milestone boundary

M6 voiceover and all later production stages are explicitly excluded. No M6 work should be inferred from Asset Factory renderer specs or audio-related future interfaces.
