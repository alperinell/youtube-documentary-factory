# ADR 0003: Separate project state from executable jobs

## Status

Accepted for Milestone 0.

## Decision

`VideoProject.status` represents editorial/pipeline state. `PipelineJob` represents retryable execution work. A failed job records its failure and attempt without destroying project data. State changes are validated against an explicit transition graph and recorded in an append-only activity log in the same transaction.

All job handlers must be idempotent. Jobs support retry, resume and cancel. Leases expire so interrupted work can be recovered. Automatic retries are bounded.

## Consequences

- Scene-level and stage-level retries can be introduced later without resetting an entire project.
- Activity history remains human-readable and auditable.
- Invalid transitions fail before persistence.

