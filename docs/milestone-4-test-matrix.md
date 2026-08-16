# Milestone 4 validation matrix — Storyboard Engine

Validation date: 2026-08-15. The clean isolated `pnpm check` run passed 10 test files and 52 tests.

| ID | Validated behavior | Evidence | Status |
| --- | --- | --- | --- |
| M4-U01 | Lossless segmentation/order | Exact reconstruction and ordered phrase assertions | `PASS` |
| M4-U02 | Scene duration bounds | 3–10 second target, tail rebalance, configurable exceptions | `PASS` |
| M4-U03 | Timeline continuity/tolerance | Cumulative starts/ends, total-duration QC error fixture | `PASS` |
| M4-U04 | Visual type validation | All twelve visual types persist; invalid provider types are rejected | `PASS` |
| M4-U05 | Search queries/fallback | Stock plans carry 2–3 queries and all scenes have fallbacks | `PASS` |
| M4-U06 | Visual repetition/diversity | Repeated concept warnings and normalized diversity score | `PASS` |
| M4-U07 | Numeric/chart grounding | Exact extracted values, attached source claim IDs, unsupported number errors | `PASS` |
| M4-U08 | QC error status | Any error forces `NEEDS_REVIEW` regardless score threshold | `PASS` |
| M4-U09 | Config bounds | Timing, tolerance, quality threshold and weight defaults/overrides | `PASS` |
| M4-I01 | Scene persistence | Full scene/spec/timing/claim/fallback records reload from SQLite | `PASS` |
| M4-I02 | Atomicity/retry | Transient provider failure leaves no partial storyboard; retry succeeds once | `PASS` |
| M4-I03 | Idempotency/duplicates | Duplicate enqueue reuses one job; handler reuse adds no scenes | `PASS` |
| M4-I04 | Scope enforcement | Wrong section/claim/project references are rejected | `PASS` |
| M4-I05 | Project state | Only approved current script in `SCRIPT_REVIEW` starts; project remains `STORYBOARDING` | `PASS` |
| M4-I06 | FREE_MODE | Paid storyboard provider is blocked before invocation | `PASS` |
| M4-S01 | Boeing script→storyboard | 96-scene persistent storyboard, 702.62 seconds, score 99.87 | `PASS` |
| M4-S02 | Narration/timeline | Exact narration, 0 gaps, 0 overlaps, 0.054% duration delta | `PASS` |
| M4-S03 | Visual/grounding/fallback | 9 used visual types, 0 repeats, 0 unsupported facts, 100% fallback | `PASS` |
| M4-S04 | Dashboard route | Direct in-process API invocation returned status 200 and 96 ordered scenes | `PASS` |
| M4-S05 | M0–M3 regressions | Entire 52-test repository suite remained green | `PASS` |

## Quality gates

```text
Lint:          PASS
Typecheck:     PASS — 14 workspace projects
Tests:         PASS — 10 files, 52 tests
Build:         PASS — worker + dashboard
Worker runtime PASS — compiled runtime start/shutdown
API route:     PASS — direct local invocation, no network listener
Boeing handoff PASS — data/milestone-4-boeing.db
```
