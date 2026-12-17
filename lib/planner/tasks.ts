import type { Person, Task } from "./model";

export const taskTemplates = [
  {
    name: "Shortlist houses in Cape Woolamai",
    steps: [
      "Confirm how many beds we need",
      "Add whole-house links to the shortlist",
      "Check group rules, parking and spit access with hosts",
      "Put the best options to a vote",
    ],
  },
  {
    name: "Confirm go-kart availability",
    steps: [
      "Confirm driver numbers",
      "Call Phillip Island Go Karts and book two 10-minute sessions",
      "Confirm the time on the Weekend page",
    ],
  },
  {
    name: "Check softboard hire at Smiths Beach",
    steps: [
      "Confirm surfer numbers and wetsuit needs",
      "Check availability for two hours with Island Surfboards",
      "Agree on a backup plan if conditions change",
      "Add pickup and return times to the itinerary",
    ],
  },
  {
    name: "Find a pub for Friday night",
    steps: [
      "Confirm Friday arrivals and dietary needs",
      "Find a local pub that can seat the group",
      "Reserve a table and update the itinerary",
    ],
  },
  {
    name: "Organise the spit and lamb",
    steps: [
      "Confirm the house allows a spit",
      "Arrange hire, fuel and pickup",
      "Order lamb, sides and dietary alternatives",
      "Assign cooks and set a start time",
    ],
  },
  {
    name: "Plan trivia and games",
    steps: [
      "Choose games and write the questions",
      "Organise teams, scoring and prizes",
      "Pack the games and answer sheets",
    ],
  },
  {
    name: "Check cars and spare seats",
    steps: [
      "List drivers and available seats",
      "Match passengers to cars both ways",
      "Confirm pickup points and departure times",
    ],
  },
  {
    name: "Finalise the guest list",
    steps: [
      "Add names from the Messenger group",
      "Check for duplicates and missing contact details",
      "Review the list with the committee before invitations",
    ],
  },
];

export function starterSteps(index: number, done = false): Task["steps"] {
  return taskTemplates[index].steps.map((name, i) => ({
    id: "step-" + i,
    name,
    owner: "",
    done,
  }));
}

// Upgrade pre-checklist snapshots in memory. Explicitly empty lists stay empty.
export function restoreTask(
  task: Omit<Task, "steps"> & { steps?: Task["steps"] },
): Task {
  const index = taskTemplates.findIndex(
    (t, i) => task.id === "job-" + i && task.name === t.name,
  );
  const steps =
    task.steps ??
    (index < 0 ? [] : starterSteps(index, task.status === "Done"));
  if (!steps.length) return { ...task, steps };
  const status = steps.every((s) => s.done)
    ? "Done"
    : steps.some((s) => s.done) || task.status === "In progress"
      ? "In progress"
      : "To do";
  return { ...task, steps, status };
}

export function belongsTo(task: Task, person: Person) {
  return (
    task.owner === person || task.steps.some((step) => step.owner === person)
  );
}
export function outstandingFor(task: Task, person: Person) {
  return (
    task.status !== "Done" &&
    (task.owner === person ||
      task.steps.some((s) => !s.done && s.owner === person))
  );
}
