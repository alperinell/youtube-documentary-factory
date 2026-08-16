# Milestone 5 — Asset Factory completion report

Date: 2026-08-16  
Scope: Milestone 5 only. Milestone 6 was not started.

## Outcome

The Asset Factory is implemented and the Boeing M4 storyboard has a persistent M5 handoff at `data/milestone-5-boeing.db`. All 96 scenes have a selected renderer-ready asset or fallback, with zero failed/unrenderable scenes and $0 external provider cost.

## What was added

- Asset and per-scene checkpoint persistence, selected-asset scope validation, cache lookup, SHA-256, license, attribution, relevance, quality, and fallback metadata.
- `@factory/assets` with deterministic ranking, configurable score threshold, duplicate penalty, programmatic renderer specs, official-document references, fallback chain, partial recovery, and idempotent jobs.
- Keyless Wikimedia Commons image/video search with creator and Commons license metadata.
- Safe binary downloader: public HTTP(S) and DNS validation, private IPv4/IPv6/link-local blocking, redirect revalidation, timeout, streaming size cap, MIME allowlist, magic-byte validation, atomic write, checksum, and partial cleanup.
- FREE_MODE provider gating; paid providers are not configured or called.
- Worker registration and configuration for score, cache path, size, timeout, and redirects.
- Dashboard **Acquire assets** flow, polling, coverage metrics, and per-scene provider/source/license/score/fallback/local-path details.

## Boeing handoff results

| Metric | Result |
| --- | ---: |
| Total scenes | 96 |
| External-media scenes | 46 |
| Programmatic-only scenes | 46 |
| Primary checkpoints | 50 |
| Fallback checkpoints | 46 |
| Failed scenes | 0 |
| Official document specs | 4 |
| Selected local files | 96 |
| Selected local bytes | 39,589 |
| Total cache files | 97 |
| Total cache bytes | 2,918,278 |
| Partial files | 0 |
| Average relevance | 92.81 |
| Average quality | 95.21 |
| Average overall asset score | 94.73 |
| Selected licensing/provenance coverage | 100% |
| Duplicate selected hashes | 0 |
| Project/job status | `GENERATING_ASSETS` / `SUCCEEDED` |
| External cost | `$0` |

The selected-asset type distribution is: CHART 8, DOCUMENT 4, ICON_ANIMATION 16, INFOGRAPHIC 26, KINETIC_TEXT 6, MAP 1, STOCK_IMAGE 17, and STOCK_VIDEO 18. The stock counts here are programmatic fallback types, not falsely labeled downloaded stock footage.

## Live provider quality decision

A real Wikimedia Commons search returned five candidates. A 5,667×3,188 Boeing 737 MAX image was downloaded and integrity-checked:

- Provider asset ID: `182792582`
- License: CC BY-SA 4.0
- Creator/attribution: `Sg1959 — CC BY-SA 4.0`
- Size: 2,878,689 bytes
- SHA-256: `2ae819135a462499dbf625713782f08cb924e6b947cca7dfc9c6e8cdb98db35b`
- Score: relevance 38.08, quality 100, license 100, overall 69.04

Because the configured minimum is 70, it was persisted as `REJECTED` and did not replace the scene fallback. The threshold was not lowered.

## Validation

Passed:

- Full repository lint
- TypeScript checks for config, database, assets, dashboard, and worker
- Boeing 96-scene worker/persistence smoke
- Idempotent job reuse and retry recovery
- Cache integrity and zero-partial-file audit
- Live Wikimedia search/download/license/checksum smoke
- Dashboard production compilation stage

Blocked by the execution environment:

- Vitest startup and the full M0–M5 regression suite: required child process was denied; the approval system then reported the account usage limit and explicitly prohibited workaround attempts.
- Recursive full-workspace typecheck: pnpm child process received `EPERM`; the five M5-critical projects were checked individually and passed.
- Worker production bundle: esbuild child process received `EPERM`.
- Dashboard final post-compilation TypeScript subprocess: application compilation succeeded, then the child process received `EPERM`.

These blocked items are not reported as passes. Re-run `pnpm check`, the worker build, and dashboard build when child-process execution is available.

## Model routing

- Sol: architecture, licensing/provenance, SSRF/download safety, quality-gate review, persistent smoke, and audit.
- Terra: core persistence/provider/job/worker and dashboard/API implementation.
- Luna: fixtures, documentation, test-matrix draft, and mechanical cleanup.
- No model-capability escalation occurred.

## Readiness

The persisted asset dataset is structurally ready for an explicitly authorized Milestone 6/7 handoff. Release-grade validation remains conditional on rerunning the environment-blocked full suite/build commands. Milestone 6 was not started.
