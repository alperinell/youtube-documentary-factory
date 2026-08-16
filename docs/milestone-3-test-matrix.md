# Milestone 3 validation matrix — Script Engine

Validation date: 2026-08-15. All automated rows below are included in the clean isolated `pnpm check` run: 8 test files, 40 tests, all passing.

| ID | Validated behavior | Evidence | Status |
| --- | --- | --- | --- |
| M3-U01 | Research brief/project/topic prerequisites | Service and handler fixtures require an approved attached topic and completed brief | `PASS` |
| M3-U02 | Adaptive ordered documentary structure | Three-section adaptive input and nine-section fixture order tests | `PASS` |
| M3-U03 | Claim grounding and risk semantics | Verified, low-confidence, conflicting, unverified, and rejected claim fixtures | `PASS` |
| M3-U04 | Hook/pacing/curiosity/clarity scores | Deterministic bounded score assertions | `PASS` |
| M3-U05 | Word count, WPM, and duration | Default and custom WPM/duration persistence tests | `PASS` |
| M3-U06 | Repetition analysis | Exact-sentence uniqueness plus normalized repeated-prose penalty | `PASS` |
| M3-U07 | Required AI-cliché detection | Required phrase set and clean alternative fixture | `PASS` |
| M3-U08 | Typed reviewer findings | Hook, pacing, filler, repetition, unsupported fact, overstatement, cliché, confusion, transition, payoff, and ending findings | `PASS` |
| M3-U09 | Targeted revision | Writer receives reviewer feedback; improved follow-up is approved | `PASS` |
| M3-U10 | Revision bounds | Limits 0 and 2 plus config bounds 0–5 | `PASS` |
| M3-U11 | FREE_MODE policy | Paid writer and reviewer are rejected before provider invocation | `PASS` |
| M3-I01 | Persistence/version history | Script, sections, reviews, scores, and claim coverage reload from SQLite | `PASS` |
| M3-I02 | Idempotency | Duplicate enqueue reuses one durable job | `PASS` |
| M3-I03 | Retry recovery | Transient writer failure retries without duplicate sections/reviews | `PASS` |
| M3-I04 | Activity audit | Angle, outline, draft, grounding, review, revision, and completion events | `PASS` |
| M3-I05 | Worker integration | Handler registration and project transition to `SCRIPT_REVIEW` | `PASS` |
| M3-I06 | Dashboard production surface | Built Next.js API returns persisted script, sections, claim IDs, metrics, and warnings | `PASS` |
| M3-S01 | Boeing M2→M3 handoff | Live-research DB produced an approved 1,698-word, 11.7-minute script | `PASS` |
| M3-S02 | Source integrity | 0 invalid claim IDs; 0 unsupported/conflicting claims used | `PASS` |
| M3-S03 | Cost boundary | `LOCAL` provider, `FREE_MODE=true`, no paid call | `PASS` |
| M3-S04 | M0–M2 regression | Entire repository suite remained green | `PASS` |

## Quality gates

```text
Lint:        PASS
Typecheck:   PASS — 13 workspace projects
Tests:       PASS — 8 files, 40 tests
Build:       PASS — worker and dashboard
Worker:      PASS — compiled runtime startup/shutdown
HTTP smoke:  PASS — production script endpoint against data/milestone-3-boeing.db
```
