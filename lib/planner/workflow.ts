import type { Plan, Task, Person } from "./model";
import { restoreTask, taskTemplates } from "./tasks";

export const calculations = [
  "attendance",
  "beds",
  "drivers",
  "surfers",
  "seats",
] as const;
export type Calculation = (typeof calculations)[number];
export const labels: Record<Calculation, string> = {
  attendance: "Final headcount",
  beds: "Overnight places",
  drivers: "Kart drivers",
  surfers: "Softboards",
  seats: "Car seats",
};
export const responsibilities: Record<Person, string> = {
  Harry: "Website, credit card expenses & reimbursements",
  "Sam Edwards": "Best man · Strategy & final decisions",
  "Sam Brand": "Remote planning, trivia & research",
  "Siyan MJ": "Melbourne · Accommodation, surf & transport",
  "Taylor McNab": "Melbourne · Karting, food & local suppliers",
};
const leads: Person[] = [
  "Siyan MJ",
  "Taylor McNab",
  "Siyan MJ",
  "Taylor McNab",
  "Taylor McNab",
  "Sam Brand",
  "Siyan MJ",
  "Sam Edwards",
];
type Step = Task["steps"][number];
const rules: Partial<Step>[][] = [
  [
    { auto: "beds" },
    {},
    { after: "job-0/step-1" },
    { owner: "Sam Edwards", after: "job-0/step-2" },
  ],
  [
    { auto: "drivers" },
    { after: "job-1/step-0" },
    { owner: "Harry", after: "job-1/step-1" },
  ],
  [
    { auto: "surfers", name: "Calculate softboards needed" },
    {},
    { owner: "Sam Edwards" },
    { owner: "Harry", after: "job-2/step-1" },
  ],
  [{}, {}, { after: "job-3/step-0" }],
  [
    { after: "job-0/step-2" },
    { after: "job-4/step-0" },
    { after: "job-4/step-1" },
    { after: "job-4/step-1" },
  ],
  [{}, {}, { owner: "Sam Edwards", after: "job-5/step-0" }],
  [
    { auto: "seats", name: "Check available seats against the headcount" },
    { after: "job-6/step-0" },
    { after: "job-6/step-1" },
  ],
  [
    { owner: "Harry" },
    { owner: "Sam Brand", after: "job-7/step-0" },
    { after: "job-7/step-1" },
  ],
];

// Run once for a pre-agent plan. Leave manual assignments, custom steps and completed work intact.
export function assignStarters(tasks: Task[]): Task[] {
  const keys = new Set(
    tasks.flatMap((t) => t.steps.map((s) => t.id + "/" + s.id)),
  );
  const result = tasks.map((task) => {
    const i = taskTemplates.findIndex(
      (template, j) => task.id === "job-" + j && task.name === template.name,
    );
    if (i < 0 || task.status === "Done") return task;
    const steps = task.steps.map((step) => {
      const j = taskTemplates[i].steps.findIndex(
        (title, k) => step.id === "step-" + k && step.name === title,
      );
      if (j < 0 || step.done || step.auto || step.after) return step;
      const rule = { ...rules[i][j] };
      if (rule.after && !keys.has(rule.after)) delete rule.after;
      if (step.owner) return { ...step, after: rule.after };
      return { ...step, ...rule };
    });
    if (
      i === 7 &&
      steps.length > 0 &&
      steps.length < 80 &&
      !steps.some((s) => s.id === "headcount")
    ) {
      steps.push({
        id: "headcount",
        name: "Count confirmed attendees",
        owner: "",
        done: false,
        auto: "attendance",
      });
    }
    if (
      i === 2 &&
      steps.length < 80 &&
      steps.some((s) => s.auto === "surfers") &&
      !steps.some((s) => s.id === "wetsuits")
    ) {
      steps.push({
        id: "wetsuits",
        name: "Confirm wetsuit needs with surfers",
        owner: "",
        done: false,
        after: "job-2/step-0",
      });
    }
    return { ...task, steps, owner: task.owner || leads[i] };
  });
  if (tasks.length < 250 && !tasks.some((t) => t.id === "treasury")) {
    result.push({
      id: "treasury",
      name: "Track expenses and reimbursements",
      owner: "Harry",
      status: "To do",
      priority: "Normal",
      due: "",
      notes:
        "Harry pays the shared costs on his card. Keep card details out of this planner. Collect contributions after the plan is agreed.",
      steps: [
        {
          id: "receipts",
          name: "Record shared purchases and keep the receipts",
          owner: "",
          done: false,
        },
        {
          id: "split",
          name: "Check the final split including Ted’s share",
          owner: "",
          done: false,
          after: "treasury/receipts",
        },
        {
          id: "repaid",
          name: "Reconcile reimbursements against the card expenses",
          owner: "",
          done: false,
          after: "treasury/split",
        },
      ],
    });
  }
  return result;
}

export function attendanceInfo(plan: Plan) {
  const named = [...plan.members, ...plan.guests];
  const confirmed = named.filter((p) => p.status === "Confirmed");
  const pending = named.filter(
    (p) => p.status === "Maybe" || p.status === "Expected",
  ).length;
  const total = confirmed.length + 1; // Ted always attends.
  const final = plan.extra === 0 && pending === 0;
  const seats = confirmed.reduce((sum, p) => sum + p.seats, 0);
  const wait = [
    plan.extra && plan.extra + " unnamed",
    pending && pending + " awaiting confirmation",
  ]
    .filter(Boolean)
    .join(" · ");
  const result: Record<Calculation, string> = {
    attendance: total + " attending including Ted",
    beds:
      total -
      plan.guests.filter((g) => g.status === "Confirmed" && !g.stay).length +
      " overnight places",
    drivers: confirmed.filter((p) => p.kart).length + 1 + " drivers",
    surfers: confirmed.filter((p) => p.surf).length + 1 + " softboards",
    seats:
      seats +
      " seats for " +
      total +
      " people" +
      (seats < total ? " · " + (total - seats) + " short" : ""),
  };
  return {
    final,
    total,
    wait,
    result,
    ready: (kind: Calculation) => final && (kind !== "seats" || seats >= total),
  };
}

export function dependencies(tasks: Task[]) {
  const nodes = new Map<string, { label: string; done: boolean }>();
  for (const task of tasks) {
    nodes.set(task.id, { label: task.name, done: task.status === "Done" });
    for (const s of task.steps)
      nodes.set(task.id + "/" + s.id, { label: s.name, done: s.done });
  }
  return nodes;
}

export class DependencyError extends Error {}

// Resolve the graph using the same rules on preview, authenticated writes and reads.
// A parent waits for its checklist and every child respects the parent's prerequisite.
export function resolveTasks(plan: Plan, previous?: Plan) {
  const info = attendanceInfo(plan);
  const prior = previous ? attendanceInfo(previous) : undefined;
  const priorSteps = new Map<string, Step>();
  for (const task of previous?.tasks ?? [])
    for (const s of task.steps) priorSteps.set(task.id + "/" + s.id, s);
  const changed = new Set<string>();
  const tasks = plan.tasks.map((t) => ({
    ...t,
    steps: t.steps.map((s) => ({ ...s })),
  }));
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const visiting = new Set<string>(),
    done = new Map<string, boolean>();
  function resolve(key: string): boolean {
    if (done.has(key)) return done.get(key)!;
    if (visiting.has(key))
      throw new DependencyError(
        "Two tasks depend on each other. Choose an earlier prerequisite.",
      );
    visiting.add(key);
    const [id, stepId] = key.split("/");
    const task = byId.get(id);
    const step = task?.steps.find((s) => s.id === stepId);
    if (!task || (stepId && !step))
      throw new DependencyError(
        "Another task still needs this item. Remove its dependency before deleting it.",
      );
    const parentReady = !task.after || resolve(task.after);
    let complete: boolean;
    if (step) {
      const ready = !step.after || resolve(step.after);
      const old = priorSteps.get(key);
      if (step.auto) {
        step.done = parentReady && ready && info.ready(step.auto);
        delete step.review;
        if (
          prior &&
          old?.done &&
          (old.auto !== step.auto ||
            prior.result[step.auto] !== info.result[step.auto])
        )
          changed.add(key);
      } else {
        const stale =
          (step.after && changed.has(step.after)) ||
          (task.after && changed.has(task.after));
        if (old?.done && step.done && (!parentReady || !ready || stale))
          step.review = true;
        step.done = parentReady && ready && !stale && step.done;
        if (step.done) delete step.review;
      }
      complete = step.done;
    } else {
      for (const s of task.steps) resolve(task.id + "/" + s.id);
      if (task.steps.some((s) => changed.has(task.id + "/" + s.id)))
        changed.add(key);
      task.status = parentReady ? restoreTask(task).status : "To do";
      complete = task.status === "Done";
    }
    visiting.delete(key);
    done.set(key, complete);
    return complete;
  }
  for (const task of tasks) resolve(task.id);
  return tasks;
}
