# Durable in-place launch requests

## Status

Accepted

## Context

An in-place `start_playbook` request could create a manager before the caller received the response. A plugin reload discarded the in-memory request key, so retrying could create a second manager and run.

## Decision

For in-place manager starts with `request_id`, save the caller-scoped key hash, argument fingerprint, workspace and reserved run ID before creating a manager. Save the daemon request and replay it with the same daemon idempotency key if the response was lost. Persist the run before delivering manager kickoff, using the existing durable manager prompt. A retry with different arguments fails and a retry of a committed request returns the original IDs.

## Consequences

The receipt survives plugin reloads, including when a manager was created but the run was not yet saved. A caller can retry an interrupted launch in its original workspace. Launches without a request key retain their existing startup behavior.
