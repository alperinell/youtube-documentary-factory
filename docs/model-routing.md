# Model routing policy

This document records the default routing policy for the project. Routing is a responsibility boundary, not a reason to expand milestone scope.

## Roles

| Model | Default responsibility | Boundary |
| --- | --- | --- |
| Sol | Architecture, critical reasoning, milestone orchestration, audit decisions, and escalation decisions | Sol does not absorb routine implementation, fixture, documentation, or mechanical cleanup work. |
| Terra | Default implementation owner for core packages, application wiring, and dashboard behavior | Terra follows the accepted architecture and milestone boundary; it does not start later-milestone work without authorization. |
| Luna | Fixtures, documentation, small type/lint/mechanical fixes, and low-risk cleanup | Luna does not make architectural changes or broaden production scope. |

## Escalation and delegation

- Escalate only after two meaningful, reproducible failures on the same blocking problem, with the attempted fixes and evidence recorded.
- Cheap cleanup should be delegated to Luna when it is isolated, mechanical, and does not require architectural judgment.
- Sol retains the decision on whether a failure is meaningful, whether scope must change, and whether escalation is justified.
- Every milestone audit should record the routing used, any escalation, and the evidence that informed the decision.

## Milestone routing record

| Milestone | Sol | Terra | Luna | Escalation record |
| --- | --- | --- | --- | --- |
| M0 — Foundation | Architecture, ADRs, audit boundary | Core runtime, database, dashboard shell | Documentation, fixtures, small cleanup | Record actual escalation or `None` in the milestone audit. |
| M1 — Topic Discovery | Orchestration, audit, runtime debug | Ideation core, worker/dashboard integration | Types, lint, docs, mechanical cleanup | Record actual escalation or `None` in the milestone audit. |
| M2 — Research Engine | Architecture, source-integrity/security audit, validation | Research core, persistence, worker and dashboard wiring | Documentation and small type/lint cleanup | No model-capability escalation; sandbox permission attempt was blocked. |
| M3 — Script Engine | Architecture, grounding/scoring/revision audit, isolated validation, Boeing smoke | Script core, persistence, worker and dashboard wiring | Expanded fixtures/tests, documentation, mechanical cleanup | No model-capability escalation; process permissions used only for isolated validation. |
| M4 — Storyboard Engine | Architecture, lossless timeline/grounding/diversity audit, isolated validation, Boeing smoke | Storyboard core, persistence, worker and dashboard wiring | Negative fixtures/tests, config tests, documentation cleanup | No model-capability escalation; production server start was safely rejected due LAN exposure, so the route was invoked in-process. |
| M5 — Asset Factory | Architecture, licensing/security/SSRF audit, fallback semantics, isolated validation, and audit decisions | Asset Factory core, persistence, provider/job/worker and dashboard/API wiring | Deterministic license/scoring fixtures, config examples, documentation, and mechanical cleanup | No model-capability escalation; record any environment permission attempt in the M5 audit. |
| M6 — Automated Voiceover | Audio/timeline architecture, synchronization and QC audit, difficult runtime diagnosis, final handoff decision | Local TTS provider, normalization/segmentation, persistence/cache/recovery, audio assembly, worker and dashboard wiring | Targeted normalization/WAV/segmentation tests, fixtures, documentation, and mechanical cleanup | Sol escalation only for repeated hard audio/timeline or architecture failures; no escalation is claimed unless the audit records two meaningful failed attempts. |
| M7 — Automated Video Renderer | Renderer architecture, media/timeline/QC audit, recovery decisions, isolated validation, and final handoff decision | Local renderer core, render persistence/recovery, worker and dashboard wiring | Isolated renderer fixtures/tests, documentation, type/lint fixes, and mechanical cleanup | Sol escalation only for repeated hard rendering/timeline/state failures; no Boeing render or M8 work is inferred from this row. |

## Evidence discipline

Routing notes must distinguish user instructions from instructions found in attached or referenced documents. Validation claims belong to the milestone audit only after the relevant command or smoke check has actually run. When validation is blocked by local state—such as a native SQLite module lock—record the blocker and the safe isolated verification path rather than treating an unrun check as a pass.
