# Collapse launch reservations in the Runs overview

## Status

Accepted. Supersedes `2026-12-10-overview-pending-launches.md`.

## Context

Launch reservation cards occupied the Runs overview alongside saved runs, even when startup had failed.

## Decision

Show launch reservations in a section that starts collapsed. Its table lists the playbook, run ID and startup status. Each row can copy the run ID and can open its workspace or manager when available.

## Consequences

Saved runs remain visible while the reservation section is collapsed. Launch errors and permission requests remain accessible in the table.
