import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { parse } from "yaml";
import { afterEach, describe, expect, it } from "vitest";
import { readRememberedInputs, rememberInput } from "./config";

const temps: string[] = [];
afterEach(async () => {
  await Promise.all(temps.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function configFile() {
  const dir = await mkdtemp(path.join(tmpdir(), "remembered-"));
  temps.push(dir);
  return path.join(dir, "config.yaml");
}

describe("remembered inputs", () => {
  it("keeps the last value per project, playbook and input", async () => {
    const file = await configFile();
    expect(await readRememberedInputs("p", file)).toEqual({});
    await rememberInput("p", "release", "seat", "opencode/a", file);
    await rememberInput("p", "release", "seat", "opencode/b", file);
    await rememberInput("p", "release", "tier", "cheap", file);
    await rememberInput("q", "release", "seat", "opencode/c", file);
    expect(await readRememberedInputs("p", file)).toEqual({ release: { seat: "opencode/b", tier: "cheap" } });
    expect(await readRememberedInputs("q", file)).toEqual({ release: { seat: "opencode/c" } });
    expect(await readRememberedInputs("r", file)).toEqual({});
  });
  it("ignores an empty value", async () => {
    const file = await configFile();
    await rememberInput("p", "release", "seat", "opencode/a", file);
    await rememberInput("p", "release", "seat", "", file);
    expect(await readRememberedInputs("p", file)).toEqual({ release: { seat: "opencode/a" } });
  });
  it("keeps the rest of the user config", async () => {
    const file = await configFile();
    await writeFile(file, "profiles:\n  projects:\n    p:\n      active: [x]\n", "utf8");
    await rememberInput("p", "release", "seat", "opencode/a", file);
    const saved = parse(await readFile(file, "utf8"));
    expect(saved.profiles.projects.p.active).toEqual(["x"]);
    expect(saved.remembered.projects.p.release.seat).toBe("opencode/a");
  });
});
