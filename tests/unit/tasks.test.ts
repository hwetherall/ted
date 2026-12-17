import { describe, expect, it } from "vitest";
import { committee, applyChange, restoreSnapshot } from "@/lib/planner/model";
import { belongsTo, outstandingFor, restoreTask } from "@/lib/planner/tasks";
import { initialSnapshot } from "@/lib/planner/seed";

describe("planning checklists", () => {
  it("upgrades old tasks once and keeps completed work and explicit removals", () => {
    const snapshot = initialSnapshot();
    const [done, open, custom, empty] = snapshot.plan.tasks;
    done.status = "Done";
    done.owner = "Sam Brand";
    custom.name = "Something else";
    empty.steps = [];
    for (const task of [done, open, custom])
      Reflect.deleteProperty(task, "steps");
    const upgraded = restoreSnapshot(snapshot);
    const [a, b, c, d] = upgraded.plan.tasks;
    expect(a.owner).toEqual("Sam Brand");
    expect(a.steps.every((s) => s.done)).toBe(true);
    expect(b.steps).toHaveLength(3);
    expect(c.steps).toHaveLength(0);
    expect(d.steps).toHaveLength(0);
    expect(restoreSnapshot(upgraded)).toEqual(upgraded);
  });
  it.each(committee)(
    "shows %s delegated work even without parent ownership",
    (person) => {
      const task = initialSnapshot().plan.tasks[3];
      task.owner = "";
      task.steps[0].owner = person;
      expect(belongsTo(task, person)).toBe(true);
      expect(outstandingFor(task, person)).toBe(true);
      task.steps[0].done = true;
      expect(outstandingFor(task, person)).toBe(false);
      task.owner = person;
      expect(outstandingFor(task, person)).toBe(true);
    },
  );
  it("checks progress on save and reopens an unfinished task", () => {
    const before = initialSnapshot();
    const plan = structuredClone(before.plan);
    expect(plan.tasks.every((t) => t.steps.length > 0)).toBe(true);
    const task = plan.tasks[3];
    task.status = "Done";
    task.steps[0].done = true;
    expect(
      applyChange(before, plan, "Siyan MJ", "checked one").plan.tasks[3].status,
    ).toBe("In progress");
    task.steps.forEach((s) => (s.done = true));
    expect(restoreTask(task).status).toBe("Done");
    task.steps[1].done = false;
    expect(restoreTask(task).status).toBe("In progress");
  });
});
