# Playbook status in the sidebar

## Status

Accepted. Supersedes the fan-out visibility policy in [Background fan-out workspaces](2026-12-04-background-fanout-workspaces.md) and the definition visibility policies in [Hidden playbooks section](2026-11-04-hidden-playbooks-section.md) and [Hidden playbooks in the run form](2026-11-13-hidden-playbooks-run-form.md).

## Context

A run can remain active while its manager is idle. Paseo's default sidebar groups by workspace activity, so it can show an active run under Done or Ready to review.

## Decision

The Playbooks sidebar uses persisted run state. Dedicated run workspaces use Paseo's background visibility, including fan-out and singleton pipeline workspaces. Runs started in existing workspaces inherit the workspace's existing visibility. Legacy YAML visibility fields still parse and have no effect.

## Consequences

Users can select the Playbooks sidebar in Paseo's sidebar settings. The Playbooks screen also lists runs independently of workspace visibility. Managers remain free to go idle between events.
