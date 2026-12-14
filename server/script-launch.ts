import { execFile, type ChildProcess } from "node:child_process";
import path from "node:path";

/** Stops a live script. On Windows, terminate its descendants before the shell disappears. */
export function stopScriptProcess(child: ChildProcess, platform = process.platform): void {
  const { pid } = child;
  if (!pid || child.exitCode !== null || child.signalCode !== null) return;
  if (platform !== "win32") {
    child.kill("SIGTERM");
    return;
  }
  const taskkill = path.win32.join(process.env.SystemRoot || "C:\\Windows", "System32", "taskkill.exe");
  execFile(taskkill, ["/PID", String(pid), "/T", "/F"], { windowsHide: true, timeout: 5000 }, (error) => {
    if (error && child.exitCode === null && child.signalCode === null) {
      console.warn(`[playbooks] could not stop Windows script tree ${pid}: ${error.message}`);
      child.kill("SIGTERM");
    }
  });
}

/** How to start a script file: the program and the arguments before the script's own (none). */
export interface ScriptLaunch {
  command: string;
  args: string[];
}

export interface ScriptLaunchOptions {
  /** `process.platform`. Anything but "win32" starts the file itself, as before. */
  platform: NodeJS.Platform;
  /** `script.interpreter` of the step: a program that takes the script's path as its argument. */
  interpreter?: string;
  /** Environment (`ProgramFiles`, `ProgramFiles(x86)`, `LOCALAPPDATA`) to find Git for Windows. */
  env?: Record<string, string | undefined>;
  /** Whether a file exists (injected for tests). */
  exists?: (file: string) => boolean;
}

/** Where Git for Windows puts its bash, most common first. */
function gitBashCandidates(env: Record<string, string | undefined>): string[] {
  const roots = [env.ProgramFiles, env["ProgramFiles(x86)"], env.LOCALAPPDATA ? path.win32.join(env.LOCALAPPDATA, "Programs") : undefined];
  return roots.filter((root): root is string => !!root).map((root) => path.win32.join(root, "Git", "bin", "bash.exe"));
}

/**
 * The program and arguments that start a script file (issue #361).
 *
 * Elsewhere than Windows the file is its own program (its shebang picks the interpreter). On Windows `spawn` without a
 * shell can only start `.exe` files (`spawn EFTYPE` otherwise), so any other file goes through an interpreter: the
 * step's `script.interpreter` if set, else by extension: `.ps1` PowerShell, `.cmd`/`.bat` cmd.exe, anything else
 * (`.sh` or no extension) bash from Git for Windows, not the WSL launcher that a bare `bash` may find first.
 */
export function scriptLaunch(file: string, options: ScriptLaunchOptions): ScriptLaunch {
  if (options.platform !== "win32") return { command: file, args: [] };
  if (options.interpreter) return { command: options.interpreter, args: [file] };
  const ext = path.win32.extname(file).toLowerCase();
  if (ext === ".exe" || ext === ".com") return { command: file, args: [] };
  if (ext === ".ps1") return { command: "powershell.exe", args: ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", file] };
  if (ext === ".cmd" || ext === ".bat") return { command: "cmd.exe", args: ["/d", "/c", file] };
  const exists = options.exists ?? (() => false);
  const bash = gitBashCandidates(options.env ?? {}).find((candidate) => exists(candidate)) ?? "bash";
  // Bash reads a backslash as an escape: hand it the path with forward slashes (C:/dir/x.sh).
  return { command: bash, args: [file.replace(/\\/g, "/")] };
}
