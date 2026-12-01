# A dependency wait: a "waiting" state with its cause, apart from running and paused

## Status

Accepted

## Context

A pr-to-prod run can sit an hour or more in a script step (`wait_deps_early`, `merge.wait_deps`)
that polls until other PRs, hence other runs, are merged. The run showed as blue "running" in the
sidebar and the panel, counted against the step limit, and the warden's slow-step check flagged it:
all three misleading, since the step is a script that burns no tokens and has nothing to do but wait.
"Paused" is not the answer either: it means stopped on purpose (a human, or the burn-rate limiter).

## Decision

**Declaring it (YAML).** A block under `script`, as the format rule asks:

```yaml
- id: wait_deps_early
  script: { run: wait_deps.sh, poll: 1m, wait: { kind: dependency } }
```

`wait` is strict (`kind` is the only key, `dependency` the only value; a new kind of wait gets its
own value) and needs `poll`: a wait is a script that says "not yet" (exit 75) until its blockers are
done. It applies to a script step only; on another kind the strict block refuses it.

**Reporting the blockers (script contract).** The blocker set is dynamic (PRs are added and merged
while the step waits), so the script reports it on each "not yet" poll, as the last stdout line, a
JSON object:

```json
{ "waiting_on": [ { "kind": "pr", "ref": "owner/repo#67" }, { "kind": "run", "ref": "run_6b4d20", "label": "build" } ] }
```

`kind` is `pr` or `run` (typed, so the UI can link and the plugin can recognise a run), `ref` the
PR (`owner/repo#n`) or the run id, `label` optional text shown instead of the ref. Entries of another
shape are dropped, duplicates merged, at most 20 kept. A "not yet" with no such line is still a wait,
with no named blocker ("waiting on dependencies"). The line is read only on exit 75: any other exit
ends the wait (success completes the step, failure fails it, as before). Why not static: a static
`wait: { on: [...] }` cannot name PRs found by the script itself; why not only a summary string: the
plugin could neither link blockers nor notice a blocker run ending.

**Before the first poll.** The step is ordinary running work until its first check ends "not yet":
the first check starts at once and has not concluded that it waits. The run turns to "waiting" when
that check ends, and back as soon as the script succeeds or fails.

**Run state.** Each script attempt gets `dependencyWait: { since, checkedAt, blockers } | null`
(default null, so older run files load). It is set on a "not yet" of a `wait` step, refreshed on
every poll (`since` kept), and cleared when the attempt ends. The run-level state is derived, never
stored (a restart sees the same answer): `runDependencyWait(run)` is non-null when the run is active
and not paused, has no open gate, no ready, queued or reported step and no running after-task, and
every running step is in a dependency wait. A run that also has an agent working is just running.
`RunSummary` carries the derived value and a per-step flag. It is separate from `pausedAt` and from
`rateHold`: a run can be waiting and rate-held (both causes show), and pausing it shows "paused".

**Accounting.** `runningStepCount` (the step limit) does not count a step in a dependency wait. The
slow-step warning (`step.slow`, the panel badge and the warden's `slow` check, which all read
`slowSteps`) never fires for a step in one: its elapsed time is null while it waits. The warden's
other checks are unchanged (a script that polls is work: `stalled` does not apply).

**Noticing a blocker ending.** When a run ends, every dependency wait that lists it as a `run`
blocker runs its check now, instead of at its next poll. `wake_on` still covers other events.

**UI.** One new semantic tone, `dependency`, in both surfaces: the sidebar state badge (a link icon
and "waiting on <blockers>", ellipsized, the row's colour teal), the run tabs and dots, the run
cards' status line ("Waiting on PR acme/app#67: wait_deps"), the graph node of the step (teal, not
pulsing, blockers named). Blue stays running, amber waiting on a human or a slot, violet paused or
held, green done. Not colour alone: its icon is a link, never the spinner or the pause. Colour:
`#46c2cb` on dark, `#0b7285` on light. A classic teal (`#2dd4bf`) is only ΔE 24 (CIE76) from the
done green `#3ecf8e` in dark; the muted cyan-green is 42 from it and 57 from the running blue (light:
53 and 60), with 6.5:1 and 4.2:1 contrast on the panel surfaces. So the soft indigo fallback was not
needed.

## Consequences

- The monorepo playbooks adopt it in a second change: add `wait: { kind: dependency }` to
  `wait_deps_early` and `merge.wait_deps` and have their scripts print the `waiting_on` line.
  Until then nothing changes for them.
- `RunSummary` and `Attempt` gain fields with defaults; no migration.
- Status lanes, dots and the tab order gain a `dependency` tone after "running" and before "paused".
- A dependency wait still holds its workspace and its `concurrency` slot: it is a live run, only
  described and counted for what it is. Releasing the reservation is a separate decision.
- Links from the UI to the PR or run are not drawn yet: refs are typed so they can be.
