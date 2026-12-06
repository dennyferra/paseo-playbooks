import { cp, mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { newRun, startAttempt } from "./engine";
import { loadPlaybooks } from "./loader";
import { Runtime } from "./runtime";
import { RunStore } from "./store";

const EXAMPLES = path.resolve(__dirname, "..", "examples");
const temps: string[] = [];
const runtimes: Runtime[] = [];
afterEach(async () => {
  await Promise.all(runtimes.splice(0).map((runtime) => runtime.dispose()));
  await Promise.all(temps.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

/** A playbook whose one step reads its agent from the `seat` input. */
const playbook = (options: { agent?: string; inputDef?: string; stepInputs?: string } = {}) => `
title: Release
inputs:
  ${options.inputDef ?? `seat: { type: string, default: "" }`}
steps:
  - id: release
    role: { name: implementer, agent: ${options.agent ?? "{ provider: claude, model: claude-haiku-5-5, mode: bypassPermissions }"}, model_from: seat }
    ${options.stepInputs ?? "inputs: [seat]"}
    outputs: { pr: {} }
`;

/** Load the playbook (no run) and return its entry, for loader validation tests. */
async function load(yaml: string) {
  const dir = await mkdtemp(path.join(tmpdir(), "model-from-"));
  temps.push(dir);
  const root = path.join(dir, ".paseo/playbooks");
  await mkdir(path.join(root, "defaults"), { recursive: true });
  await cp(path.join(EXAMPLES, ".paseo/plugins/playbooks/roles"), path.join(root, "roles"), { recursive: true });
  await writeFile(path.join(root, "defaults/main.yaml"), "");
  await writeFile(path.join(root, "release.yaml"), yaml);
  return { dir, entry: (await loadPlaybooks(dir)).entries.find((candidate) => candidate.id === "release")! };
}

/** The daemon API these paths touch. */
function fakePaseo() {
  const created: Array<{ config: { provider?: string; modeId?: string; thinkingOptionId?: string }; title: string }> = [];
  const ref = () => ({
    refresh: async () => ({ agent: { id: "m", status: "idle", provider: "claude", model: null, archivedAt: null } }),
    send: async () => undefined,
    archive: async () => undefined,
  });
  const workspace = {
    agents: {
      create: async (input: (typeof created)[number]) => {
        created.push(input);
        return { id: `step-${created.length}`, send: async () => undefined };
      },
    },
  };
  const providers = {
    listModels: async (provider: string) =>
      provider === "claude"
        ? { provider, models: [{ id: "claude-opus-5-5", thinkingOptions: [{ id: "medium" }, { id: "high" }] }, { id: "claude-haiku-5-5" }] }
        : provider === "codex"
          ? { provider, models: [{ id: "gpt-5.5" }] }
          : { provider, models: [], error: `unknown provider ${provider}` },
  };
  return { paseo: { agents: { ref }, workspaces: { ref: () => workspace }, providers }, created };
}

async function setup(options: { yaml?: string; inputs?: Record<string, string> } = {}) {
  const { dir, entry } = await load(options.yaml ?? playbook());
  expect(entry.errors).toEqual([]);
  const store = new RunStore(path.join(dir, "runs"));
  await store.init();
  await store.create(newRun({ id: "run_x", playbook: entry.playbook!, workspaceId: "ws", workspaceDir: dir, projectId: "p", branch: null, managerAgentId: "m", inputs: options.inputs ?? {}, now: new Date().toISOString() }));
  const fake = fakePaseo();
  const runtime = new Runtime(store, { autoStartAgents: false });
  runtimes.push(runtime);
  await runtime.attach(fake.paseo as never);
  return { store, runtime, ...fake };
}

describe("role.model_from", () => {
  it("runs the attempt on the model a step input selects", async () => {
    const { store, runtime, created } = await setup({ inputs: { seat: "codex/gpt-5.5" } });
    await runtime.startStep("m", "run_x", "release", "");
    expect(created[0]!.config.provider).toBe("codex/gpt-5.5");
    expect(store.get("run_x")!.steps.release!.attempts[0]!.agents).toMatchObject([{ target: "codex/gpt-5.5", why: "model" }]);
  });
  it("keeps the role's chain when the input is empty", async () => {
    const { store, runtime, created } = await setup({ inputs: { seat: "" } });
    await runtime.startStep("m", "run_x", "release", "");
    expect(created[0]!.config.provider).toBe("claude/claude-haiku-5-5");
    expect(store.get("run_x")!.steps.release!.attempts[0]!.agents).toMatchObject([{ target: "claude/claude-haiku-5-5", why: "chain" }]);
  });
  it("lets the manager's explicit model win over the input", async () => {
    const { runtime, created } = await setup({ inputs: { seat: "codex/gpt-5.5" } });
    await runtime.startStep("m", "run_x", "release", "", { target: "claude/claude-opus-5-5" });
    expect(created[0]!.config.provider).toBe("claude/claude-opus-5-5");
  });
  it("keeps the step's mode on a model of the same provider", async () => {
    const { runtime, created } = await setup({ inputs: { seat: "claude/claude-opus-5-5" } });
    await runtime.startStep("m", "run_x", "release", "");
    expect(created[0]!.config).toMatchObject({ provider: "claude/claude-opus-5-5", modeId: "bypassPermissions" });
  });
  it("refuses a model the provider does not list", async () => {
    const { runtime } = await setup({ inputs: { seat: "claude/claude-sonnet-9" } });
    await expect(runtime.startStep("m", "run_x", "release", "")).rejects.toThrow(/has no model "claude-sonnet-9"/);
  });
  it("accepts an enum input (the Start form's picker)", async () => {
    const { store, runtime, created } = await setup({
      yaml: playbook({ inputDef: `seat: { type: enum, values: [claude/claude-haiku-5-5, codex/gpt-5.5], default: codex/gpt-5.5 }` }),
      inputs: { seat: "codex/gpt-5.5" },
    });
    await runtime.startStep("m", "run_x", "release", "");
    expect(created[0]!.config.provider).toBe("codex/gpt-5.5");
    expect(store.get("run_x")!.steps.release!.attempts[0]!.agents).toMatchObject([{ target: "codex/gpt-5.5", why: "model" }]);
  });
  it("refuses a model_from input the step does not declare", async () => {
    const { entry } = await load(playbook({ stepInputs: "" }));
    expect(entry.errors).toContainEqual(expect.stringMatching(/role\.model_from "seat": declare it under the step's `inputs`/));
  });
  it("refuses a model_from input that is not a string", async () => {
    const { entry } = await load(playbook({ inputDef: "seat: { type: number }" }));
    expect(entry.errors).toContainEqual(expect.stringMatching(/role\.model_from "seat" must be a string or enum input/));
  });
  it("loads `remember` on a string or enum input", async () => {
    const { entry } = await load(playbook({ inputDef: `seat: { type: enum, values: [claude/claude-haiku-5-5, codex/gpt-5.5], remember: true }` }));
    expect(entry.errors).toEqual([]);
    expect(entry.playbook!.inputs.seat).toMatchObject({ type: "enum", remember: true });
  });
  it("refuses `remember` on a non-string input", async () => {
    const { entry } = await load(playbook({ inputDef: "seat: { type: number, remember: true }" }));
    expect(entry.errors).toContainEqual(expect.stringMatching(/`remember` only applies to string and enum inputs/));
  });
});
