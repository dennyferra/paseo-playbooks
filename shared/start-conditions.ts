import { z } from "zod";

export const StartConditionSchema = z.union([
  z.object({ run: z.object({
    /** Same-daemon run ID, or a reference to a launch input. */
    id: z.string().min(1).max(200),
    /** Whether any terminal outcome suffices. */
    outcome: z.enum(["success", "terminal"]).default("success"),
  }).strict() }).strict(),
  z.object({ check: z.object({
    /** Daemon-operator-approved evaluator name. */
    name: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/),
    /** Launch input expressions passed to the evaluator. */
    inputs: z.record(z.string().max(100), z.string().max(32_000)).default({}),
  }).strict() }).strict(),
]);
export const StartAfterSchema = z.array(StartConditionSchema).min(1).max(20);
export type StartCondition = z.infer<typeof StartConditionSchema>;

export const LaunchBlockerSchema = z.object({
  ref: z.string().min(1).max(500),
  detail: z.string().min(1).max(2000),
}).strict();
export type LaunchBlocker = z.infer<typeof LaunchBlockerSchema>;
