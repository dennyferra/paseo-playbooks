import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { LaunchBlockerSchema, type StartCondition } from "../shared/start-conditions";
import { lookup, replaceRefs, templateRefs } from "../shared/vars";
import type { VarValue } from "../shared/types";

export const DEFAULT_START_CHECK_INTERVAL_MS = 10 * 60_000;
const START_CHECK_TIMEOUT_MS = 90_000;
const CheckInstallation = z.union([
  z.string().transform((executable) => ({ executable, intervalMs: DEFAULT_START_CHECK_INTERVAL_MS })),
  z.strictObject({
    executable: z.string(),
    intervalMs: z.number().int().min(15_000).max(86_400_000).default(DEFAULT_START_CHECK_INTERVAL_MS),
  }),
]);

const CheckResult = z.object({
  status: z.enum(["ready", "waiting", "blocked"]),
  blockers: z.array(LaunchBlockerSchema).max(20).default([]),
  state: z.json().optional(),
}).strict();
export type CheckResult = z.infer<typeof CheckResult>;

export function resolveStartConditions(conditions: StartCondition[], inputs: Record<string, VarValue>): StartCondition[] {
  const resolve = (template: string) => replaceRefs(template, (ref) => {
    if (!ref.startsWith("inputs.")) throw new Error(`Start conditions can only reference launch inputs: ${ref}`);
    const value = lookup({ inputs }, ref);
    return value === undefined ? "" : String(value);
  });
  return conditions.map((condition) => {
    if ("run" in condition) {
      const id = resolve(condition.run.id);
      if (!/^run_[a-zA-Z0-9_-]{1,100}$/.test(id)) throw new Error("A run prerequisite must resolve to a run ID.");
      return { run: { ...condition.run, id } };
    }
    const values = Object.fromEntries(Object.entries(condition.check.inputs).map(([key, value]) => [key, resolve(value)]));
    if (JSON.stringify(values).length > 64_000) throw new Error("Start check inputs exceed 64 KB.");
    return { check: { ...condition.check, inputs: values } };
  });
}

export function startConditionRefs(conditions: StartCondition[]): string[] {
  return conditions.flatMap((condition) => "run" in condition ? templateRefs(condition.run.id) :
    Object.values(condition.check.inputs).flatMap(templateRefs));
}

/** The executable is selected by the operator. Repository config supplies only a name and data. */
export async function runStartCheck(
  dataDir: string, name: string, request: { requestId: string; projectId: string | null; inputs: Record<string, string>; state?: z.infer<ReturnType<typeof z.json>> },
  signal: AbortSignal,
): Promise<{ result: CheckResult; intervalMs: number }> {
  const config = z.record(z.string(), z.unknown()).parse(JSON.parse(await readFile(path.join(dataDir, "start-checks.json"), "utf8")));
  if (!Object.hasOwn(config, name)) throw new Error("Start check is not installed.");
  const { executable, intervalMs } = CheckInstallation.parse(config[name]);
  if (!path.isAbsolute(executable)) throw new Error("Start check requires an absolute executable path.");
  const stdout = await new Promise<string>((resolve, reject) => {
    const child = execFile(executable, [], {
      cwd: dataDir,
      env: { PATH: process.env.PATH },
      signal,
      timeout: START_CHECK_TIMEOUT_MS,
      killSignal: "SIGKILL",
      maxBuffer: 128_000,
    }, (error, output) => error ? reject(error) : resolve(output));
    child.stdin?.on("error", reject);
    child.stdin?.end(JSON.stringify(request));
  });
  const result = CheckResult.parse(JSON.parse(stdout));
  if (result.state !== undefined && JSON.stringify(result.state).length > 32_000) throw new Error("Start check state exceeds 32 KB.");
  if (result.status !== "ready" && result.blockers.length === 0) throw new Error("Start check did not explain its blocker.");
  return { result, intervalMs };
}
