# Milestone 6 test matrix — Automated Voiceover

Status: **PASS** — evidence captured on `2026-08-16`. M7 is excluded.

| ID | Requirement | Result | Evidence |
| --- | --- | --- | --- |
| M6-U01 | English money/number/date/year normalization | `PASS` | Targeted Vitest; `$1.9 billion`, US date and Boeing model fixtures |
| M6-U02 | Acronym and pronunciation dictionary | `PASS` | FAA, SSRN, MAX, Boeing, Lion Air and custom protected override tests |
| M6-U03 | Natural lossless scene segmentation | `PASS` | Ordered scene IDs; segment source joins exactly to narration |
| M6-U04 | Local TTS provider | `PASS` | Real Windows SAPI RIFF/WAV production using Zira |
| M6-U05 | FREE_MODE and zero cost | `PASS` | Local descriptor, policy gate, persisted usage sum `$0` |
| M6-I01 | Segment cache reuse | `PASS` | Stable rerun: 24 calls before/after, no attempt changes |
| M6-I02 | Selective recovery/invalidation | `PASS` | Date fix invalidated only segment 8; one new call, then stable zero-call rerun |
| M6-I03 | PCM WAV assembly | `PASS` | Compatible concatenation and mixed-format rejection tests |
| M6-I04 | Real duration measurement | `PASS` | WAV data measured `757,034 ms`; persisted duration matches |
| M6-I05 | Audio QC | `PASS` | Header/PCM/peak/silence/continuity checks; no errors |
| M6-S01 | 96-scene sync and preservation | `PASS` | 96 timings; scene order/narration/assets hashes unchanged |
| M6-S02 | Coverage and continuity | `PASS` | `100%`, gap `0`, overlap `0`, last end equals audio |
| M6-S03 | Persistent M7 handoff | `PASS` | `data/milestone-6-boeing.db`, track READY, project GENERATING_VOICE |
| M6-S04 | Dashboard playback | `PASS` | Secure scoped route, Range `206`, WAV `RIFF` bytes |
| M6-S05 | Full regression/build gate | `PASS WITH WARNINGS` | 72 tests; lint/typecheck/build pass; 3 non-fatal Turbopack tracing warnings |

Full details, failed first attempts, and environment notes are recorded in `docs/milestone-6-audit.md`.
