# Deferred starts

A standalone playbook can declare an AND-list of prerequisites. The Run button
and `start_playbook` reserve a run ID while these prerequisites are outstanding.

```yaml
start:
  after:
    - run: { id: "{{ inputs.upstream_run }}", outcome: success }
    - check:
        name: anyshift-prs
        inputs:
          explicit: "{{ inputs.depends_on_prs }}"
          own: "{{ inputs.pr_urls }}"
```

A run prerequisite refers to a run on the same daemon. `success` requires
completion. `terminal` also accepts failed and canceled runs. The API accepts
additional conditions via `after` on `runs.start` and `start_playbook`.

## Verify a child reservation

Use the saved run record when it exists. Before a child workspace exists,
`get_run` shows launch status. Scripts with access to the persisted Playbooks
data can independently read
`<Playbooks plugin data>/launch-intents/jobs/<reserved runId>.json`.
On Anyshift-lab the daemon path is
`/home/paseo/.paseo/plugin-data/lerenn/paseo-playbooks/launch-intents/jobs/`.
Use the same mounted plugin data directory as the saved run reader if the path
inside the script environment differs.

The launch file is atomically replaced. For child verification use top-level
`runId`, `status`, and `workspaceId`, and
`reservation.playbook.id`, `reservation.projectId`, and
`reservation.inputs` (resolved typed values, including defaults). A deferred
child has a null workspace ID until provisioning assigns one. States are
`deferred`, `blocked`, `dismissed`, `preparing`, `starting`,
`manager-started`, `failed`, and `recovery-required`. A `blocked` record
preserves the reservation and its blockers. A `dismissed` record is a
cancellation. `failed` and `recovery-required` need operator attention.
A verified deferred child can outlive its launcher workspace.

## Install a pre-launch check

Place `start-checks.json` in the Playbooks plugin data directory. It maps check
names to absolute paths of executables installed by the daemon operator. The
plugin calls the executable directly with that directory as its working
directory, without a shell or agent environment. The default interval after an evaluation finishes is 10 minutes and the
next evaluation time survives a reload. Use
`{"anyshift-prs":{"executable":"/absolute/path","intervalMs":600000}}`
to override the interval for a check. A check can run for up to 90 seconds.
The executable receives one
JSON object on standard input and writes one JSON result to standard output.

```json
{"requestId":"run_123abc","projectId":"prj_example","inputs":{"own":"https://github.com/example/repo/pull/42"}}
```

```json
{"status":"waiting","blockers":[{"ref":"example/repo#41","detail":"Waiting for merge"}],"state":{"dependencies":["example/repo#41"]}}
```

The statuses are `ready`, `waiting`, and `blocked`. Include at least one
blocker for `waiting` or `blocked`. The plugin persists each check's optional
JSON `state` and supplies it to subsequent calls for the same reservation.
Check crashes, timeouts, missing integrations, and malformed results remain
pending. The operator supplies approved integrations and private credentials.
For GitHub reads, use the policy-controlled
[GitHub Proxy service](https://github.com/lerenn/paseo-github-proxy/blob/1e969097cb3728a5a6f734f637cb793e6fd5dbdf/docs/client-api.md#playbooks-deferred-start-service).
