import { describe, it, expect } from "vitest";
import { applyChange, restoreSnapshot } from "@/lib/planner/model";
import { initialSnapshot, newGuest } from "@/lib/planner/seed";
import { resolveTasks, attendanceInfo } from "@/lib/planner/workflow";
import { mergeAdvice, suggestion } from "@/lib/planner/advice";

describe("delegation", () => {
  it("assigns the starter leads and keeps old edits, votes and custom steps", () => {
    const snapshot = initialSnapshot();
    const t = snapshot.plan.tasks;
    expect(new Set(t.map((task) => task.owner))).toEqual(
      new Set([
        "Siyan MJ",
        "Taylor McNab",
        "Harry",
        "Sam Edwards",
        "Sam Brand",
      ]),
    );
    delete snapshot.plan.workflow;
    t[1].owner = "Harry";
    t[1].steps[0].name = "Custom name";
    delete t[1].steps[0].auto;
    t[1].steps[0].done = true;
    Object.assign(snapshot.plan.polls[0].votes, {
      "Sian MJ": "Fish and chips",
    });
    const result = restoreSnapshot(snapshot);
    expect(result.plan.tasks[1].owner).toBe("Harry");
    expect(result.plan.tasks[1].steps[0]).toMatchObject({
      done: true,
      name: "Custom name",
    });
    expect(result.plan.polls[0].votes["Siyan MJ"]).toBe("Fish and chips");
    expect(restoreSnapshot(result)).toEqual(result);
  });
  it("waits for unnamed, expected and undecided people, then computes the right totals", () => {
    const snapshot = initialSnapshot();
    const { plan } = snapshot;
    expect(groundTruth(plan)).toBe(false);
    function groundTruth(p: typeof plan) {
      return resolveTasks(p)[0].steps[0].done;
    }
    plan.extra = 0;
    expect(groundTruth(plan)).toBe(false);
    for (const member of plan.members)
      if (member.status === "Expected") member.status = "Confirmed";
    plan.guests.push({
      ...newGuest(),
      id: "x",
      name: "Test",
      status: "Maybe",
      kart: false,
      surf: false,
      stay: false,
    });
    expect(groundTruth(plan)).toBe(false);
    plan.guests[0].status = "Confirmed";
    expect(groundTruth(plan)).toBe(true);
    expect(attendanceInfo(plan).result).toMatchObject({
      attendance: "6 attending including Ted",
      beds: "5 overnight places",
      drivers: "5 drivers",
      surfers: "5 softboards",
    });
    expect(resolveTasks(plan)[6].steps[0].done).toBe(false);
    plan.members[0].seats = 6;
    expect(resolveTasks(plan)[6].steps[0].done).toBe(true);
  });
  it("enforces the booking order on save even if a client submits every step as done", () => {
    const before = initialSnapshot();
    const draft = structuredClone(before.plan);
    draft.tasks[1].steps.forEach((s) => (s.done = true));
    const updated = applyChange(before, draft, "Harry", "attempted completion");
    expect(updated.plan.tasks[1].steps.map((s) => s.done)).toEqual([
      false,
      false,
      false,
    ]);
    draft.extra = 0;
    draft.members.forEach((m) => {
      if (m.status === "Expected") m.status = "Confirmed";
    });
    draft.tasks[1].steps[1].done = false;
    expect(resolveTasks(draft)[1].steps.map((s) => s.done)).toEqual([
      true,
      false,
      false,
    ]);
    draft.tasks[1].steps[1].done = true;
    expect(resolveTasks(draft)[1].status).toBe("Done");
  });
  it("flags a completed booking for review after the participant count changes", () => {
    const before = initialSnapshot();
    before.plan.extra = 0;
    before.plan.members.forEach((m) => {
      if (m.status === "Expected") m.status = "Confirmed";
    });
    before.plan.tasks[1].steps.forEach((s) => (s.done = true));
    before.plan.tasks = resolveTasks(before.plan);
    const draft = structuredClone(before.plan);
    draft.members[0].kart = false;
    const after = applyChange(before, draft, "Harry", "updated attendance");
    const [, booking, site] = after.plan.tasks[1].steps;
    expect(booking).toMatchObject({ done: false, review: true });
    expect(site).toMatchObject({ done: false, review: true });
    expect(restoreSnapshot(after)).toEqual(after);
  });
  it("checks dependencies across jobs and rejects loops and deleted prerequisites", () => {
    const { plan } = initialSnapshot();
    const [a, b] = plan.tasks;
    a.after = b.id;
    a.steps[1].done = true;
    expect(resolveTasks(plan)[0].steps[1].done).toBe(false);
    b.after = a.id + "/step-1";
    expect(() => resolveTasks(plan)).toThrow(/each other/);
    b.after = "missing";
    expect(() => resolveTasks(plan)).toThrow(/deleting/);
  });
  it("accepts only known roles, earlier dependencies and bounded automated actions", () => {
    const input = {
      lead: "local_stay",
      steps: [
        { name: "Count beds", assign: "beds", after: 0 },
        { name: "Book house", assign: "local_stay", after: 1 },
      ],
    };
    const task = mergeAdvice(
      { ...initialSnapshot().plan.tasks[0], steps: [], owner: "" },
      suggestion.parse(input),
    );
    expect(task.owner).toBe("Siyan MJ");
    expect(task.steps[0].auto).toBe("beds");
    expect(task.steps[1].after).toBe(task.id + "/" + task.steps[0].id);
    expect(suggestion.safeParse({ ...input, lead: "stranger" }).success).toBe(
      false,
    );
    input.steps[1].after = 2;
    expect(suggestion.safeParse(input).success).toBe(false);
  });
});
