import { lookup, templateRefs, type TemplateContext } from "../shared/vars";
import type { VarValue } from "../shared/types";

type Input = { value: VarValue | undefined; source: string };

export type StepPromptMaterial = {
  template: string;
  rendered: string;
  bindings: Record<string, unknown>;
  inputs: Record<string, Input>;
  outputs: Record<string, VarValue>;
  fullIncludesInputs: boolean;
  feedback: string | null;
  brief: string;
  attempt: string;
};

export function stepPromptBindings(template: string, context: TemplateContext): Record<string, unknown> {
  return Object.fromEntries([...new Set(templateRefs(template))].map((ref) => [ref, lookup(context, ref)]));
}

/** The first full prompt may only have shown the inputs interpolated into its instructions. */
export function fullPromptMaterial(material: StepPromptMaterial): StepPromptMaterial {
  if (material.fullIncludesInputs) return material;
  const inputs = Object.fromEntries(Object.entries(material.inputs).filter(([name]) =>
    Object.hasOwn(material.bindings, `inputs.${name}`)));
  return { ...material, inputs };
}

function display(value: unknown): string {
  if (value === undefined) return "(unset)";
  return typeof value === "string" && value !== "" ? value : JSON.stringify(value);
}

function changes<T>(before: Record<string, T>, after: Record<string, T>, same: (a: T, b: T) => boolean): Array<[string, T | undefined]> {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap<[string, T | undefined]>((key) => {
    if (!Object.hasOwn(after, key)) return [[key, undefined]];
    return Object.hasOwn(before, key) && same(before[key]!, after[key]!) ? [] : [[key, after[key]!]];
  });
}

/** Substitutions inside code or attached to a word/path are safer when shown in their original sentence. */
function needsRenderedInstructions(template: string, changed: Set<string>): boolean {
  const inlineCode = /(`+)[\s\S]*?\1/g;
  const compound = /[^\s(:,!?]\{\{\s*[\w.-]+\s*\}\}|\{\{\s*[\w.-]+\s*\}\}(?:[\w/\\-]|\.[\w/])/g;
  return [...template.matchAll(inlineCode), ...template.matchAll(compound)].some(([part]) =>
    templateRefs(part).some((ref) => changed.has(ref)));
}

export function stepPromptDelta(previous: StepPromptMaterial, current: StepPromptMaterial): string {
  const sections = [current.attempt];
  const bindings = changes(previous.bindings, current.bindings, (a, b) =>
    Object.is(a, b) || (a !== null && b !== null && typeof a === "object" && typeof b === "object" &&
      JSON.stringify(a) === JSON.stringify(b)));
  const resendInstructions = previous.template !== current.template ||
    (previous.rendered !== current.rendered && (bindings.length === 0 ||
      needsRenderedInstructions(current.template, new Set(bindings.map(([ref]) => ref)))));
  const rendered = resendInstructions && current.rendered;
  const seen = new Map<string, string>();
  if (rendered) {
    sections.push(rendered);
    for (const [ref, value] of Object.entries(current.bindings)) {
      if (typeof value === "string" && value.trim() && rendered.includes(value)) seen.set(value, `${ref} in the instructions above`);
    }
  } else if (resendInstructions) {
    sections.push("The previous step instructions were removed.");
  }

  const text = (value: unknown, label: string) => {
    if (typeof value !== "string" || !value.trim()) return display(value);
    const first = seen.get(value);
    if (first) return `(same text as ${first})`;
    seen.set(value, label);
    return value;
  };
  const context: string[] = [];
  if (!resendInstructions) {
    for (const [ref, value] of bindings) context.push(`- ${ref}: ${text(value, ref)}`);
  }
  for (const [name, input] of changes(previous.inputs, current.inputs, (a, b) => Object.is(a.value, b.value) && a.source === b.source)) {
    const ref = `inputs.${name}`;
    // A changed binding already names its input. Keep separate source changes visible.
    if (input && Object.hasOwn(current.bindings, ref) && (resendInstructions || bindings.some(([key]) => key === ref)) &&
        (!previous.inputs[name] || previous.inputs[name].source === input.source)) continue;
    context.push(`- ${ref}${input ? ` (source: ${input.source})` : ""}: ${text(input?.value, ref)}`);
  }
  for (const [name, value] of changes(previous.outputs, current.outputs, Object.is)) {
    const label = `saved output ${name}`;
    context.push(`- ${label}: ${text(value, label)}`);
  }
  if (context.length > 0) sections.push(["Current context changes (use these values with the existing instructions):", ...context].join("\n"));
  if (current.feedback) sections.push(`Feedback to address (from the previous round):\n${text(current.feedback, "feedback")}`);
  if (current.brief) sections.push(`Brief from the Playbook Manager:\n${text(current.brief, "manager brief")}`);
  return sections.join("\n\n");
}
