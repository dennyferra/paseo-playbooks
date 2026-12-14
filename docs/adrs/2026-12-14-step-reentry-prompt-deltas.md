# Step re-entry prompt deltas

## Status

Accepted

## Context

The default step re-entry policy resumes a matching agent for successive attempts. The full
attempt prompt repeats instructions and inputs in that conversation while also serving as the
payload for replacing or restarting the agent.

## Decision

Use an in-memory baseline of the last successful dispatch for that step and provider
conversation. Send changed bindings, inputs and saved outputs with the fresh attempt token
and current feedback. Render updated instructions when substituting a binding inside code or
a compound expression. Reference identical feedback already present in the delta.

Keep the full attempt prompt in the run record for replacement, failover and restart.
Send it whenever the previous delivery or provider conversation cannot be matched.

## Consequences

The first dispatch after a plugin reload establishes a new baseline. A provider without a
conversation identifier receives full prompts. Step recovery reads the original full
payload and needs no persisted delta state or playbook format change.
