# Pause runs on provider safety stops

## Status

Accepted

## Context

A provider safety stop can end a manager or step turn without a report. Normal wake-ups and report reminders can start another turn before an operator reviews the interruption.

## Decision

When the current turn contains a recognized provider safety diagnostic in the turn failure, a system error, or a provider notice prefixed with `[System Error]`, persist the affected agent and step on the run and use the existing draining pause. Keep the attempt, reports, inbox, and gates. Display the reason in the run panel and get_run. An operator resumes through the existing run action after reviewing the timeline and outstanding findings. Quota fallback does not handle safety stops.

## Consequences

In-flight steps may finish and report while the run is paused. Detection relies on known provider diagnostics and the timeline available at turn end. The plugin records the affected agent and step without duplicating provider error content into run state.
