import { z } from "zod";
import { committee, type Task } from "./model";
import { calculations } from "./workflow";

export const roles = [
  "web",
  "best_man",
  "remote",
  "local_stay",
  "local_events",
] as const;
export const assignmentOptions = [...roles, ...calculations] as const;
export const adviceInput = z
  .object({
    title: z.string().trim().min(1).max(160),
    steps: z.array(z.string().trim().min(1).max(160)).max(12),
  })
  .strict();
export type AdviceInput = z.infer<typeof adviceInput>;
export const suggestion = z
  .object({
    lead: z.enum(roles),
    steps: z
      .array(
        z
          .object({
            name: z.string().trim().min(1).max(160),
            assign: z.enum(assignmentOptions),
            after: z.int().min(0),
          })
          .strict(),
      )
      .min(1)
      .max(12),
  })
  .strict()
  .refine((d) => d.steps.every((s, i) => s.after <= i));
export type Suggestion = z.infer<typeof suggestion>;

export function mergeAdvice(draft: Task, advice: Suggestion): Task {
  const lead = committee[roles.indexOf(advice.lead)];
  const steps: Task["steps"] = [];
  for (const [i, proposed] of advice.steps.entries()) {
    const old = draft.steps[i];
    const step = old ?? {
      id: crypto.randomUUID(),
      name: proposed.name,
      done: false,
      owner: "" as const,
    };
    if (step.done || step.auto || step.owner) {
      steps.push(step);
      continue;
    }
    const owner = committee[roles.findIndex((r) => r === proposed.assign)];
    const auto = calculations.find((c) => c === proposed.assign);
    const prior = proposed.after ? steps[proposed.after - 1] : null;
    steps.push({
      ...step,
      owner: owner || "",
      auto,
      after: step.after || (prior ? draft.id + "/" + prior.id : undefined),
    });
  }
  return { ...draft, owner: draft.owner || lead, steps };
}
