# Cross-repository worktree isolation

## Status

Accepted

## Context

A caller can work from an operational directory without Git and still need to run an isolated playbook against a separate repository. The workspace that owns the agents and the Git checkout that owns the worktree serve different purposes.

## Decision

`start_playbook` and `validate_playbooks` accept `repo` and `baseRef` together. The daemon resolves the local Git checkout and pins the requested ref before launch. The pinned checkout supplies the playbook when it contains that ID. A playbook defined in the caller's workspace can supply an ID absent from the pinned checkout. The caller's workspace hosts the manager and steps. The external checkout owns the worktree, its isolation guard, and cleanup.

## Consequences

Preflight and worktree creation use the same target commit. A caller-owned workspace is never archived as a workspace created by this launch. Request IDs include the checkout arguments and preserve the pinned base on retry. Runs created without an explicit checkout keep their existing behavior.
