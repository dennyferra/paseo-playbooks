# Durable deferred starts

## Status

Accepted

## Context

A prerequisite can keep a launch waiting for hours. Workspace provisioning and agent startup are unnecessary while the prerequisite is unresolved.

## Decision

A standalone new-workspace launch can declare `start.after`, an AND-list of condition blocks. `run` observes a same-daemon run's saved outcome. `check` calls a named daemon-operator-approved evaluator before workspace creation. The evaluator owns integration policy and returns readiness, blockers and opaque durable state. Execution failures remain waiting.

Persist the requested inputs, reserved run ID, request ID, and conditions in the existing launch journal. Serialize claim and dismissal on the same record. The persisted claim precedes provisioning, which uses the existing daemon idempotency key. A definite impossibility stays Blocked until dismissed.

## Consequences

The Runs screen exposes pending entries and blockers before a workspace exists. Callers can verify a reservation by its reserved run ID without retaining their original workspace. New check types can use the evaluator boundary. Projects configure their own read-only integration and discovery rules.
