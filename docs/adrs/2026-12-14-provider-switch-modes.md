# Modes for step provider switches

## Status

Accepted

## Context

A mode belongs to a provider. Dynamic routing and provider fallback need a way to select the destination provider's mode.

## Decision

Allow `role.route.mode` to be a literal or an input template. `role.route.require_mode: true` requires a destination mode before launching a step, including when a manager overrides its target or the step falls back. A selected explicit mode is validated against the destination provider's catalog. The optional mode on a named provider fallback overrides inherited settings. Existing string fallbacks and playbooks that omit a mode keep their current behavior.

## Consequences

Unattended playbooks can require a valid mode while existing playbooks can continue relying on provider defaults. Step model overrides accept an explicit mode, which stays with the pending model across a restart.
