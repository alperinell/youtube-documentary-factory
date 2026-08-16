# Milestone 6 audit — Automated Voiceover

Audit date: `2026-08-16`  
Status: **PASS — READY FOR MILESTONE 7 HANDOFF**

References: `docs/master-spec.md`, `docs/model-routing.md`, `docs/milestone-5-audit.md`, `docs/milestone-6-test-matrix.md`.

## Scope boundary

M6 converts the approved script from `data/milestone-5-boeing.db` into local narration, durable segments, measured audio, synchronized scene timings, QC evidence, dashboard playback, and `data/milestone-6-boeing.db`. The approved script, scene order/narration, and selected asset links remain unchanged. M7 rendering was not started.

## Implementation evidence

| Requirement | Status | Evidence |
| --- | --- | --- |
| Local/free provider and `FREE_MODE=true` | `PASS` | `windows-sapi`, `Microsoft Zira Desktop`, Windows PowerShell 5.1 host; usage cost `$0` |
| Spoken normalization | `PASS` | `packages/voiceover/src/voiceover.test.ts`: money, dates, Boeing 737/737-9, years, FAA/SSRN/MAX |
| Pronunciation dictionary | `PASS` | Persisted overrides: Boeing, MAX, FAA, SSRN, Lion Air; caller overrides are protected from acronym rewriting |
| Segmentation/cache/recovery | `PASS` | 23 durable segments; one changed date segment was selectively regenerated; the following run added `0` TTS calls and did not increment attempts |
| Final audio and measured duration | `PASS` | `data/voiceover/project_1696c305-dbb6-4f74-b610-f69cd4b7c548/narration.wav`; PCM WAV; `757,034 ms` |
| Sentence/section timestamps | `PASS` | 98 sentence cues and 9 section cues persisted from measured timing |
| 96-scene synchronization | `PASS` | 96 timings, first start `0`, last end `757,034`; scene identity/order/narration and 96 asset links unchanged |
| Audio QC and dashboard playback | `PASS` | QC passed; Range request returned `206`, `audio/wav`, `RIFF`, 1,024 bytes |

## Validation results

| Check | Result |
| --- | --- |
| Initial M6 `corepack pnpm check` | `FAIL` — dashboard TS18047 (`assets.summary` nullable); Vitest/build did not run in that attempt |
| Minimal validation-driven fix | `PASS` — changed only `assets?.summary.sceneCount` to `assets?.summary?.sceneCount` |
| Re-run `corepack pnpm check` | `PASS` |
| Full lint | `PASS` |
| Recursive typecheck | `PASS` — 16/17 scope entries; all 16 child workspaces passed and the remaining entry is the root |
| Full Vitest | `PASS` — 12 files, 72 tests |
| Worker production build | `PASS` — tsup ESM and declarations |
| Dashboard production build | `PASS WITH WARNINGS` — 3 Turbopack dynamic-filesystem tracing warnings |
| Worker runtime smoke | `PASS WITH ENVIRONMENT NOTE` — start and graceful SIGINT shutdown logs observed; PTY wrapper returned `1` because Ctrl+C was intentional |
| Boeing handoff smoke | `PASS` — job succeeded, idempotency reused, integrity/QC/timeline invariants passed |
| Dashboard playback smoke | `PASS` — snapshot `200`, audio Range `206` |

The first normalization test run was also a real `FAIL` (numeric month and custom uppercase override handling). Both spoken-text bugs were fixed minimally; the rerun passed 7/7 targeted tests. Only the affected cached audio segment was regenerated.

## Final metrics

| Metric | Result |
| --- | ---: |
| Input / handoff | `data/milestone-5-boeing.db` / `data/milestone-6-boeing.db` |
| Provider / voice / rate | `windows-sapi` / `Microsoft Zira Desktop` / `-1` |
| Final measured duration | `757,034 ms` (`12:37.034`) |
| Audio | PCM 16-bit WAV, 22,050 Hz, mono, 33,385,256 bytes |
| Segments | `23 ready / 0 failed` |
| Storyboard synchronization | `96 / 96` |
| Narration coverage | `100%` |
| Timeline gaps / overlaps | `0 / 0` (`0 ms / 0 ms`) |
| Audio QC | `PASS`; peak `0.8209`, silence ratio `0.2369`, errors `[]` |
| External cost | `$0` |
| Approved script SHA-256 | `6f77703403d88fc6266f0430664529f36cf734931b957949a37e08d475efafcb` before and after |

## Model routing record

- Sol: architecture, local-host diagnosis, audio/timeline/QC audit, integrity checks, real handoff, and final decision.
- Terra: voiceover domain/database/provider/package, worker wiring, and dashboard/API implementation.
- Luna: normalization/segmentation/WAV tests, M5 documentation correction, M6 matrices, and mechanical documentation work.
- Escalation: no capability escalation after two failed Terra attempts. The two targeted normalization failures were found by Luna tests and fixed at the Sol audit boundary; execution permission and pnpm non-TTY issues were environment events, not model escalation.

## Exit decision

M6 is ready for M7 input. The persistent handoff is `data/milestone-6-boeing.db`; the final narration is stored beside the project voice cache. **Milestone 7 was not started.**
