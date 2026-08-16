# ADR 0002: Local-first database with an explicit persistence boundary

## Status

Accepted for Milestone 0; PostgreSQL migration required before multi-worker production scale.

## Decision

Use SQLite in WAL mode as the zero-cost, zero-service local database. All writes go through repository interfaces and transactions. Schema and application services avoid SQLite-specific business rules.

The job store uses leases, idempotency keys and optimistic version checks. Milestone 0 supports one worker process. The repository boundary is the migration seam for a PostgreSQL implementation using row-level locking before horizontal worker scaling.

## Consequences

- The project runs locally without Docker or a hosted database.
- Dashboard and a single worker can share a durable database.
- Multi-worker concurrency is intentionally not claimed until a PostgreSQL adapter and contention tests exist.

