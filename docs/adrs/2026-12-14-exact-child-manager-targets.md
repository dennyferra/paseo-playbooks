# Exact child manager targets

## Status

Accepted

## Context

An unattended caller may require specific settings for an attached Playbook Manager. The ordinary manager selection uses the playbook's configured targets and quota information.

## Decision

`start_playbook` accepts an optional `managerTarget` with `attachToCaller` or `managerAgentId`. Require a provider and model. Validate the model and any supplied mode and thinking option against the provider catalog. Compare the daemon's agent snapshot to the requested settings before creating the run or sending kickoff. A new manager is created without a kickoff prompt.

## Consequences

Callers can rely on the verified target or receive a launch error. An absent mode or thinking option leaves that setting to the provider. Calls that omit `managerTarget` retain the normal target selection.
