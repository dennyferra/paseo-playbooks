import { needsReview } from "../shared/gates";
import type { RunSummary } from "../shared/types";
import { runBadge } from "../shared/workspace-badges";

export const sidebarGroups = ["needsInput", "working", "waiting", "failed", "done"] as const;

export function sidebarGroup(run: RunSummary): typeof sidebarGroups[number] {
  if (run.gates.some(needsReview)) return "needsInput";
  const { state } = runBadge(run);
  if (state === "running") return "working";
  if (state === "done") return "done";
  if (state === "failed" || state === "canceled") return "failed";
  return "waiting";
}
