# Milestone 5 audit — Asset Factory

Audit date: 2026-08-16  
Status: **IMPLEMENTED — regression/build rerun complete; recursive workspace typecheck PASS (15/16 scope entries, all 15 child workspace projects passed)**

References: `docs/master-spec.md`, `docs/model-routing.md`, `docs/milestone-4-audit.md`, and `docs/milestone-5-test-matrix.md`.

## Scope

M5 turns a complete storyboard into selected, downloaded, cached, programmatic, or fallback assets. It covers relevance/quality/license ranking, safe public downloads, attribution metadata, cache reuse, scene checkpoints, retry/idempotency, and FREE_MODE. Voiceover, rendering, production QC, thumbnails, publishing, and M6 remain outside this audit.

## Implementation evidence

| Requirement | Status | Evidence |
| --- | --- | --- |
| Asset provider and Wikimedia adapter | `PASS` | Live keyless search returned five Commons candidates; one CC BY-SA image was downloaded with creator, license, attribution, MIME, size, and SHA-256 intact. |
| Candidate ranking and commercial-license filtering | `PASS` | The live image scored 69.04 and was correctly persisted as `REJECTED`, not selected, because it missed the configured threshold of 70. |
| Safe URL/download boundary | `PASS` | Public DNS, IPv4/IPv6/link-local rejection, redirect revalidation, streaming cap, timeout, MIME allowlist, magic bytes, atomic rename, checksum, and partial cleanup are implemented and covered by the completed regression suite. |
| Programmatic/document renderer specs | `PASS` | Boeing smoke persisted 92 structured programmatic specs plus four official-source document specs without changing M4 scenes. |
| Cache and asset metadata persistence | `PASS` | 97 files, 2,918,278 bytes, zero `.part` files; all selected rows carry local path/hash/license provenance. |
| Fallback and failure handling | `PASS` | All 46 external-media scenes used renderer-ready programmatic fallback when no candidate was supplied to the deterministic handoff run; zero scenes failed. |
| Job/state/idempotency/FREE_MODE boundaries | `PASS` | One scoped job was reused, completed `SUCCEEDED`, project remains `GENERATING_ASSETS`, and external cost is $0. |

## Validation results

```text
corepack pnpm check (initial sandbox attempt) BLOCKED — child-process spawn returned EPERM
corepack pnpm check (escalated retry)        PASS
Full lint                                    PASS
Recursive full-workspace typecheck           PASS — scope 15/16; all 15 child workspace projects declaring typecheck passed; the 16th scope entry is the workspace root
Full Vitest regression suite                 PASS — 11 files, 65 tests
Worker production build                      PASS
Worker runtime smoke                         PASS — FREE_MODE=true startup and graceful SIGINT shutdown observed; PTY wrapper exit 1 is the intentional Ctrl+C harness result
Dashboard production build                   PASS — two non-fatal Turbopack dynamic filesystem-tracing warnings
Boeing worker smoke                          PASS — 96/96 renderable, 0 failed
Live provider/download smoke                 PASS — 5 candidates, 1 verified download, $0
Cache/checkpoint persistence                  PASS
Fallback/retry/idempotency                   PASS
FREE_MODE boundary                           PASS — paid-provider policy test included in the completed suite
```

## Boeing M4 → M5 handoff

Input: `data/milestone-4-boeing.db`  
Persistent output: `data/milestone-5-boeing.db`

| Metric | Result |
| --- | ---: |
| Total / external / programmatic-only scenes | 96 / 46 / 46 |
| Primary / fallback / failed checkpoints | 50 / 46 / 0 |
| Official document specs | 4 |
| Selected local files / selected bytes | 96 / 39,589 |
| Total cache files / bytes / partials | 97 / 2,918,278 / 0 |
| Average relevance / quality / overall | 92.81 / 95.21 / 94.73 |
| Selected licensing/provenance coverage | 100% |
| Duplicate selected hashes | 0 |
| Project / job / cost | `GENERATING_ASSETS` / `SUCCEEDED` / `$0` |

The additional live Commons candidate was downloaded and integrity-checked, then rejected at 69.04 rather than lowering the threshold. This is intentional evidence that fallback wins over a weak primary asset.

## Open risks

- Public Wikimedia search is an external, rate-limited adapter and is not a deterministic unit-test dependency.
- Downloaded media still requires ongoing real file-signature, size, redirect, and public-host validation when provider adapters change.
- A fallback asset is operationally useful but is not evidence that the requested visual was acquired; provenance and reason must remain visible.
- SQLite remains a local single-worker target; cache concurrency, multi-worker contention, and deployment hardening need separate validation.

## Model routing record

- Sol: M5 architecture, licensing/security boundary, fallback semantics, audit decisions, and final validation review.
- Terra: Asset Factory core, database/worker/dashboard integration, and provider wiring.
- Luna: deterministic license/scoring fixtures, documentation, config examples, and small mechanical cleanup.
- No model-capability escalation is recorded for this M5 cleanup task.

## Milestone boundary

The M5 implementation and persistent handoff are complete. The requested full regression/build rerun passed after the required escalated retry; recursive workspace typecheck is **PASS** with scope 15/16 because all 15 child workspace projects that declare `typecheck` completed successfully and the 16th scope entry is the workspace root. No M6 voiceover, TTS, audio synchronization, or later production implementation is included in this audit.
