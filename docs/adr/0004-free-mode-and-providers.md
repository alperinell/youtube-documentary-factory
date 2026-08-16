# ADR 0004: FREE MODE is an enforced policy boundary

## Status

Accepted for Milestone 0.

## Decision

Every provider declares a cost class: `FREE`, `LOCAL` or `PAID`. Provider selection and invocation pass through a policy gate. With `FREE_MODE=true`, paid providers cannot execute even if configured. Disabled and fake providers are first-class implementations for local operation and tests.

Usage and cost records are stored per video project, including zero-cost operations. Future paid calls require an estimate and explicit approval before execution.

## Consequences

- A provider cannot bypass cost controls from feature code.
- Tests can prove that FREE MODE blocks paid work without making external calls.
- Paid quality upgrades remain adapters rather than pipeline rewrites.

