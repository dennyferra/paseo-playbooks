# Confirm detached job follow-ups from saved runs

## Status

Accepted

## Context

The earlier pending follow-up decision allowed a launch acknowledgement to clear an ejected
job. Workspace preparation or manager creation could fail before the replacement run existed.

## Decision

Keep a detached job pending until its replacement has a saved run or an operator explicitly
records that no follow-up is needed. Save the job and settlement identity on a new workspace
launch before provisioning. Report the launch separately from confirmed follow-up history.
Use one idempotent manager creation request and save the run before delivering its kickoff.

Retain legacy links and derive confirmation from the run store. For an ambiguous legacy
kickoff, adopt the matching idle manager. A replacement in an otherwise empty workspace
requires explicit confirmation of a terminal failed daemon creation receipt and the matching
original inputs. Hold its ready steps for operator inspection.

## Consequences

The panel and get_run expose pending follow-ups and preserve failure diagnostics. Reloads and
repeated requests retain the same job, inputs and launch identity. A prior dispatch with
uncertain outcome remains protected from duplicate manager creation.
