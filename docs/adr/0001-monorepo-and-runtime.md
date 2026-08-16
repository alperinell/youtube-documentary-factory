# ADR 0001: TypeScript monorepo and runtime boundaries

## Status

Accepted for Milestone 0.

## Decision

Use a pnpm TypeScript monorepo with two executable applications:

- `apps/dashboard`: the human review and control surface.
- `apps/worker`: background pipeline/job execution.

Domain rules, persistence, provider contracts, configuration, logging and pipeline orchestration live in separate internal packages. Applications compose those packages and do not own business rules.

## Consequences

- Later providers and channels can be added without coupling them to the dashboard.
- The worker can scale independently from the dashboard.
- Milestone boundaries can be enforced at package and test level.

