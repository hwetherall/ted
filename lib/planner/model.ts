import { z } from "zod";
import { assignStarters, calculations, resolveTasks } from "./workflow";
import { restoreTask } from "./tasks";

export const committee = [
  "Harry",
  "Sam Edwards",
  "Sam Brand",
  "Siyan MJ",
  "Taylor McNab",
] as const;
export const days = ["Friday", "Saturday", "Sunday"];
export const bookings = [
  "Proposed",
  "Researching",
  "Awaiting confirmation",
  "Booked",
  "Cancelled",
] as const;
export const attendance = [
  "Expected",
  "Confirmed",
  "Maybe",
  "Declined",
] as const;
export const bases = [
  "Fixed",
  "Per person",
  "Per driver",
  "Per surfer",
] as const;
export const stages = ["To do", "In progress", "Done"] as const;
const title = z.string().trim().min(1).max(160);
const note = z.string().trim().max(2000);
const count = z.int().min(0).max(200);
const cents = z.int().min(0).max(100000000);
const id = z.string().regex(/^[a-zA-Z0-9-]{1,70}$/);
const url = z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(2048)]);
const owner = z.union([z.literal(""), z.enum(committee)]);
const votes = z.partialRecord(z.enum(committee), z.string().max(160));
const after = z
  .string()
  .regex(/^[a-zA-Z0-9-]{1,70}(\/[a-zA-Z0-9-]{1,70})?$/)
  .optional();
const stepSchema = z.object({
  id,
  name: title,
  owner,
  done: z.boolean(),
  after,
  review: z.boolean().optional(),
  auto: z.enum(calculations).optional(),
});
const taskSchema = z.object({
  after,
  id,
  name: title,
  owner,
  due: z.union([z.literal(""), z.iso.date()]),
  priority: z.enum(["Normal", "High"]),
  status: z.enum(stages),
  notes: note,
  steps: z
    .array(stepSchema)
    .max(80)
    .refine((rows) => unique(rows)),
});
const member = z.object({
  status: z.enum(attendance),
  kart: z.boolean(),
  surf: z.boolean(),
  seats: count,
  notes: note,
});
const guest = member.extend({
  id,
  name: title,
  nickname: note,
  email: z.union([z.literal(""), z.email()]),
  phone: note,
  invited: z.boolean(),
  diet: note,
  stay: z.boolean(),
});
const house = z.object({
  id,
  name: title,
  url,
  price: cents,
  capacity: count,
  bedrooms: count,
  beds: count,
  notes: note,
  votes,
});
const unique = (rows: { id: string }[]) =>
  new Set(rows.map((row) => row.id)).size === rows.length;
export const planSchema = z
  .object({
    workflow: z.literal(1).optional(),
    extra: count,
    price: cents,
    selected: z.union([id, z.literal("")]),
    members: z
      .array(member)
      .length(5)
      .refine((rows) => rows[2]?.status === "Declined"),
    guests: z.array(guest).max(200).refine(unique),
    houses: z.array(house).max(50).refine(unique),
    costs: z
      .array(
        z.object({
          id,
          name: title,
          basis: z.enum(bases),
          amount: cents,
          estimate: z.boolean(),
        }),
      )
      .max(80)
      .refine(unique)
      .refine((rows) =>
        rows.some((r) => r.id === "house" && r.basis === "Fixed"),
      ),
    tasks: z.array(taskSchema).max(250).refine(unique),
    agenda: z
      .array(
        z.object({
          id,
          name: title,
          day: z.int().min(0).max(2),
          time: title,
          location: note,
          notes: note,
          url,
          status: z.enum(bookings),
          owner,
        }),
      )
      .max(100)
      .refine(unique),
    polls: z
      .array(
        z.object({
          id,
          name: title,
          options: z
            .array(title)
            .min(2)
            .max(10)
            .refine((a) => new Set(a).size === a.length),
          votes,
          result: z.string().max(160),
        }),
      )
      .max(100)
      .refine(unique),
  })
  .refine(
    (data) =>
      !data.selected ||
      data.houses.some((h) => h.id === data.selected && h.price > 0),
  );
export type Plan = z.infer<typeof planSchema>;
export type Guest = Plan["guests"][number];
export type Task = z.infer<typeof taskSchema>;
export type House = Plan["houses"][number];
export type Activity = Plan["agenda"][number];
export type Poll = Plan["polls"][number];
export type Cost = Plan["costs"][number];
export type Person = (typeof committee)[number];
export type Snapshot = {
  revision: number;
  plan: Plan;
  history: { by: Person; action: string; at: string }[];
};

export function restoreSnapshot(snapshot: Snapshot): Snapshot {
  const saved = structuredClone(snapshot);
  if (!saved.plan.workflow) {
    // Rename the organiser in identity fields only. Do not touch free text.
    const rename = (value: string) =>
      value === "Sian MJ" ? "Siyan MJ" : value;
    for (const row of [
      ...saved.plan.agenda,
      ...saved.plan.tasks,
      ...saved.plan.tasks.flatMap((t) => t.steps ?? []),
    ])
      row.owner = rename(row.owner) as Task["owner"];
    for (const item of saved.history) item.by = rename(item.by) as Person;
    for (const row of [...saved.plan.houses, ...saved.plan.polls])
      row.votes = Object.fromEntries(
        Object.entries(row.votes).map(([k, v]) => [rename(k), v]),
      );
    saved.plan.tasks = assignStarters(saved.plan.tasks.map(restoreTask));
    saved.plan.workflow = 1;
  }
  const plan = planSchema.parse({
    ...saved.plan,
    tasks: saved.plan.tasks.map(restoreTask),
  });
  plan.tasks = resolveTasks(plan);
  return { ...saved, plan };
}

export function forecast(plan: Plan) {
  const included = (row: Plan["members"][number]) =>
    row.status === "Expected" || row.status === "Confirmed";
  const guests = plan.guests.filter(included);
  const attending = [...plan.members.filter(included), ...guests];
  const heads = 1 + attending.length + plan.extra;
  const payers = heads - 1;
  const sleepers = heads - guests.filter((g) => !g.stay).length;
  const drivers = heads - attending.filter((p) => !p.kart).length;
  const surfers = heads - attending.filter((p) => !p.surf).length;
  const seats = attending.reduce((a, p) => a + p.seats, 0);
  const house = plan.houses.find((h) => h.id === plan.selected && h.price > 0);
  const quantities = {
    Fixed: 1,
    "Per person": heads,
    "Per driver": drivers,
    "Per surfer": surfers,
  };
  const lines = plan.costs.map((row) => {
    const qty = quantities[row.basis];
    const amount = row.id === "house" && house ? house.price : row.amount;
    return { ...row, qty, amount, total: qty * amount };
  });
  const fixed = lines.reduce(
    (sum, r) => sum + (r.basis === "Fixed" ? r.total : 0),
    0,
  );
  const total = lines.reduce((sum, r) => sum + r.total, 0);
  const income = plan.price * payers;
  const share = payers ? Math.ceil(total / payers) : null;
  const houseLimit =
    60000 * payers - total + (lines.find((r) => r.id === "house")?.total || 0);
  return {
    heads,
    payers,
    sleepers,
    drivers,
    surfers,
    seats,
    house,
    lines,
    fixed,
    total,
    income,
    share,
    net: income - total,
    houseLimit,
  };
}

// Only the signed-in member can add, change or withdraw their vote.
export function applyChange(
  before: Snapshot,
  data: unknown,
  by: Person,
  action: string,
): Snapshot {
  const plan = planSchema.parse(data);
  plan.workflow = 1;
  plan.tasks = resolveTasks(plan, before.plan);
  for (const key of ["polls", "houses"] as const) {
    for (const row of plan[key]) {
      const prev = before.plan[key].find((p) => p.id === row.id);
      const vote = row.votes[by];
      row.votes = { ...prev?.votes };
      if ("options" in row) {
        if (
          prev &&
          "options" in prev &&
          (prev.name !== row.name ||
            JSON.stringify(prev.options) !== JSON.stringify(row.options))
        )
          throw Error("Poll changed");
        if (row.result && !row.options.includes(row.result))
          throw Error("Unknown option");
        if (prev && "result" in prev && prev.result) continue;
        if (vote && !row.options.includes(vote)) throw Error("Unknown vote");
      } else if (vote && vote !== "yes") throw Error("Unknown vote");
      if (vote) row.votes[by] = vote;
      else delete row.votes[by];
    }
  }
  const entry = {
    by,
    action: title.parse(action),
    at: new Date().toISOString(),
  };
  return {
    revision: before.revision + 1,
    plan,
    history: [entry, ...before.history].slice(0, 20),
  };
}

export function toggleVote(current: Poll["votes"], by: Person, choice: string) {
  const next = { ...current };
  if (next[by] === choice) delete next[by];
  else next[by] = choice;
  return next;
}
