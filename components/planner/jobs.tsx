import { belongsTo, outstandingFor, restoreTask } from "@/lib/planner/tasks";
import { suggestTask } from "@/app/admin/suggest";
import { mergeAdvice } from "@/lib/planner/advice";
import {
  attendanceInfo,
  calculations,
  labels,
  dependencies,
} from "@/lib/planner/workflow";
import { useState } from "react";
import {
  Check,
  ChevronRight,
  Plus,
  Pencil,
  X,
  Sparkles,
  LockKeyhole,
  Bot,
} from "lucide-react";
import {
  committee,
  toggleVote,
  stages,
  type Poll,
  type Task,
} from "@/lib/planner/model";
import {
  Add,
  Choice,
  Editor,
  Heading,
  Jump,
  Notes,
  Owner,
  put,
  TextField,
  useApp,
} from "./shared";

function Prerequisite({
  task,
  step,
  onChange,
}: {
  task: Task;
  step?: Step;
  onChange: (after?: string) => void;
}) {
  const { plan } = useApp();
  const targets = plan.tasks.filter((t) => t.id !== task.id);
  const value = step ? step.after : task.after;
  return (
    <label className="prereq">
      {step ? "Wait for" : "Start task after"}
      <select
        value={value || ""}
        onChange={(e) => onChange(e.target.value || undefined)}
      >
        <option value="">No prerequisite</option>
        {step && (
          <optgroup label="This task">
            {task.steps
              .filter((s) => s.id !== step.id)
              .map((s, i) => (
                <option key={s.id} value={task.id + "/" + s.id}>
                  {s.name || "Step " + (i + 1)}
                </option>
              ))}
          </optgroup>
        )}
        {targets.map((t) => (
          <optgroup key={t.id} label={t.name}>
            <option value={t.id}>Finish {t.name}</option>
            {t.steps.map((s) => (
              <option key={s.id} value={t.id + "/" + s.id}>
                {s.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

function EditTask({ task, close }: { task: Task; close: () => void }) {
  const { plan, save, preview } = useApp();
  const [edit, set] = useState(() =>
    task.id ? task : { ...task, id: crypto.randomUUID() },
  );
  const [thinking, think] = useState(false);
  const [feedback, report] = useState("");
  async function suggest() {
    think(true);
    report("");
    try {
      const result = await suggestTask(
        {
          title: edit.name,
          steps: edit.steps.map((s) => s.name),
        },
        preview,
      );
      if (!result.advice) {
        report(result.error);
        return;
      }
      set((draft) => mergeAdvice(draft, result.advice));
      report(
        "Mistral filled the draft. Review the owner, steps and prerequisites before saving.",
      );
    } catch {
      report("Couldn’t reach the planner. Your draft is unchanged.");
    } finally {
      think(false);
    }
  }
  return (
    <Editor
      title={task.id ? "Edit task" : "New task"}
      pending={thinking}
      close={close}
      submit={() =>
        save(
          {
            tasks: task.id
              ? put(plan.tasks, restoreTask(edit))
              : [...plan.tasks, restoreTask(edit)],
          },
          "updated the task list",
        )
      }
      remove={
        task.id
          ? () =>
              save(
                { tasks: plan.tasks.filter((t) => t.id !== task.id) },
                "removed a task",
              )
          : undefined
      }
    >
      <fieldset className="stack" disabled={thinking}>
        <TextField
          required
          label="Task"
          value={edit.name}
          onChange={(name) => set({ ...edit, name })}
        />
        <div className="assist">
          <button
            type="button"
            disabled={thinking || !edit.name.trim()}
            className="jump"
            onClick={suggest}
          >
            <Sparkles size={17} />
            {thinking ? "Planning…" : "Plan with Mistral"}
          </button>
          <small>
            Suggest owners, steps and dependencies. Sends only the task and step
            titles to OpenRouter.
          </small>
          {feedback && <p role="status">{feedback}</p>}
        </div>
        <div className="pair">
          <Owner
            value={edit.owner}
            onChange={(owner) => set({ ...edit, owner })}
          />
          <TextField
            label="Due date"
            type="date"
            value={edit.due}
            onChange={(due) => set({ ...edit, due })}
          />
          {!edit.steps.length && (
            <Choice
              label="Status"
              options={stages}
              value={edit.status}
              onChange={(status) => set({ ...edit, status })}
            />
          )}
          <Choice
            label="Priority"
            value={edit.priority}
            options={["Normal", "High"] as const}
            onChange={(priority) => set({ ...edit, priority })}
          />
        </div>
        <Prerequisite
          task={edit}
          onChange={(after) => set({ ...edit, after })}
        />
        <section className="stepEditor">
          <div className="split">
            <h3>Subtasks</h3>
            <button
              className="jump"
              type="button"
              disabled={edit.steps.length >= 80}
              onClick={() =>
                set({
                  ...edit,
                  steps: [
                    ...edit.steps,
                    {
                      id: crypto.randomUUID(),
                      name: "",
                      owner: "",
                      done: false,
                    },
                  ],
                })
              }
            >
              <Plus size={16} /> Add subtask
            </button>
          </div>
          <p>
            Steps go to the task owner unless you choose someone else. Finish
            every step to complete the task.
          </p>
          {edit.steps.map((step, i) => {
            const update = (patch: Partial<typeof step>) =>
              set({ ...edit, steps: put(edit.steps, { ...step, ...patch }) });
            return (
              <div className="stepFields" key={step.id}>
                <input
                  aria-label={"Subtask " + (i + 1)}
                  required
                  maxLength={160}
                  placeholder="What needs doing?"
                  value={step.name}
                  onChange={(e) => update({ name: e.target.value })}
                />
                <StepOwner step={step} parent={edit.owner} set={update} />
                <button
                  aria-label={"Remove subtask " + (i + 1)}
                  type="button"
                  onClick={() =>
                    set({
                      ...edit,
                      steps: edit.steps.filter((s) => s.id !== step.id),
                    })
                  }
                >
                  <X size={17} />
                </button>
                <Prerequisite
                  task={edit}
                  step={step}
                  onChange={(after) => update({ after })}
                />
              </div>
            );
          })}
        </section>
        <Notes
          label="Notes & links"
          value={edit.notes}
          onChange={(notes) => set({ ...edit, notes })}
        />
      </fieldset>
    </Editor>
  );
}
type Step = Task["steps"][number];
function StepOwner({
  step,
  parent,
  set,
}: {
  step: Step;
  parent: Task["owner"];
  set: (value: Partial<Step>) => void;
}) {
  const { busy } = useApp();
  return (
    <select
      disabled={busy}
      aria-label={"Assign " + (step.name || "new subtask")}
      value={step.auto || step.owner}
      onChange={(e) => {
        const auto = calculations.find((k) => k === e.target.value);
        set({
          auto,
          owner: auto ? "" : (e.target.value as Step["owner"]),
          done: auto || step.auto ? false : step.done,
        });
      }}
    >
      <option value="">
        {parent ? parent + " (task owner)" : "Unassigned"}
      </option>
      {committee.map((name) => (
        <option key={name}>{name}</option>
      ))}
      <optgroup label="Automatic calculations">
        {calculations.map((kind) => (
          <option key={kind} value={kind}>
            Agent · {labels[kind]}
          </option>
        ))}
      </optgroup>
    </select>
  );
}

function TaskItem({
  row,
  compact,
  personal,
  edit,
  agentOnly,
}: {
  agentOnly: boolean;
  row: Task;
  compact: boolean;
  personal: boolean;
  edit: () => void;
}) {
  const { plan, me, save, busy } = useApp();
  const [open, expand] = useState(
    !compact && (agentOnly || row.status !== "Done"),
  );
  const nodes = dependencies(plan.tasks);
  const blocker = (key?: string) =>
    key && !nodes.get(key)?.done ? nodes.get(key)?.label : undefined;
  const blocked = blocker(row.after);
  const counts = attendanceInfo(plan);
  const completed = row.steps.filter((s) => s.done).length;
  const update = (patch: Partial<Task>, action: string) =>
    save({ tasks: put(plan.tasks, restoreTask({ ...row, ...patch })) }, action);
  const updateStep = (step: Step, patch: Partial<Step>, action: string) =>
    update(
      {
        steps: put(row.steps, { ...step, ...patch }),
        status: patch.done === false ? "To do" : row.status,
      },
      action,
    );
  const details = [
    row.owner || "Unassigned",
    row.due && "Due " + row.due,
    blocked && "Waiting for " + blocked,
    row.steps.length
      ? completed + " of " + row.steps.length + " done"
      : row.status,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <article className="job">
      <div className="task inline">
        {row.steps.length === 0 && (
          <input
            type="checkbox"
            aria-label={"Complete " + row.name}
            disabled={busy || !!blocked}
            checked={row.status === "Done"}
            onChange={(e) =>
              update(
                { status: e.target.checked ? "Done" : "To do" },
                e.target.checked ? "completed a task" : "reopened a task",
              )
            }
          />
        )}
        <button
          className="inline grow"
          aria-expanded={open}
          onClick={() => expand(!open)}
        >
          <ChevronRight className={open ? "expanded" : ""} size={17} />
          <span className="grow">
            <span className={row.status === "Done" ? "strike" : ""}>
              {row.name}
            </span>
            <small>{details}</small>
          </span>
        </button>
        {row.priority === "High" && row.status !== "Done" && (
          <span className="tag warm">High</span>
        )}
        {!compact && !row.owner && row.status !== "Done" && (
          <button
            className="jump"
            disabled={busy}
            onClick={() => update({ owner: me }, "claimed a task")}
          >
            Claim
          </button>
        )}
        <button aria-label={"Edit " + row.name} onClick={edit}>
          <Pencil size={16} />
        </button>
      </div>
      {open && (
        <div className="steps">
          {row.notes && <p>{row.notes}</p>}
          {row.steps
            .filter((s) =>
              agentOnly
                ? !!s.auto
                : !personal || row.owner === me || s.owner === me,
            )
            .map((step) => {
              const wait = blocked || blocker(step.after);
              return (
                <div
                  className={"step" + (wait ? " waiting" : "")}
                  key={step.id}
                >
                  <div className="stepText">
                    {step.auto ? (
                      <div className="autoStep">
                        <Bot size={20} />
                        <div>
                          <b>{step.name}</b>
                          <small>
                            {wait
                              ? "Waiting for " + wait
                              : counts.final
                                ? counts.result[step.auto]
                                : "Waiting for final attendance"}
                          </small>
                        </div>
                      </div>
                    ) : (
                      <>
                        <label className="tick">
                          <input
                            type="checkbox"
                            checked={step.done}
                            disabled={busy || !!wait}
                            onChange={(e) =>
                              updateStep(
                                step,
                                { done: e.target.checked },
                                e.target.checked
                                  ? "completed a subtask"
                                  : "reopened a subtask",
                              )
                            }
                          />
                          <span className={step.done ? "strike" : ""}>
                            {step.name}
                          </span>
                        </label>
                        {step.review && (
                          <small className="waitingOn">
                            Previously completed. Verify the existing
                            arrangements before ticking again.
                          </small>
                        )}
                        {wait && (
                          <small className="waitingOn">
                            <LockKeyhole size={12} />
                            Waiting for {wait}
                          </small>
                        )}
                      </>
                    )}
                  </div>
                  <StepOwner
                    step={step}
                    parent={row.owner}
                    set={(patch) =>
                      updateStep(step, patch, "reassigned a subtask")
                    }
                  />
                </div>
              );
            })}
          {!row.steps.length && (
            <button className="jump" onClick={edit}>
              Edit task & add subtasks
            </button>
          )}
        </div>
      )}
    </article>
  );
}
export function TaskRows({
  rows,
  compact = false,
  personal = false,
  agentOnly = false,
}: {
  rows: Task[];
  compact?: boolean;
  personal?: boolean;
  agentOnly?: boolean;
}) {
  const [edit, set] = useState<Task | null>(null);
  return (
    <>
      {rows.map((row) => (
        <TaskItem
          key={row.id}
          row={row}
          compact={compact}
          personal={personal}
          agentOnly={agentOnly}
          edit={() => set(row)}
        />
      ))}
      {!rows.length && (
        <p>
          {personal
            ? "Nothing assigned to you yet. Open All tasks to claim a job."
            : "No tasks here. Time for a cuppa."}
        </p>
      )}
      {edit && <EditTask task={edit} close={() => set(null)} />}
    </>
  );
}
export function Tasks() {
  const { plan, me } = useApp();
  const [adding, set] = useState(false);
  const [active, select] = useState(() =>
    plan.tasks.some((t) => outstandingFor(t, me)) ? "My tasks" : "All tasks",
  );
  const counts = attendanceInfo(plan);
  const rows = plan.tasks.filter(
    (t) =>
      active === "All tasks" ||
      (active === "Agent" && t.steps.some((s) => s.auto)) ||
      (active === "My tasks"
        ? belongsTo(t, me)
        : active === "Unassigned"
          ? !t.owner
          : active === t.status),
  );
  return (
    <>
      <Heading
        title="Things to sort"
        intro={
          plan.tasks.filter((t) => t.status === "Done").length +
          " of " +
          plan.tasks.length +
          " tasks complete."
        }
      >
        <Add onClick={() => set(true)}>New task</Add>
      </Heading>
      <section className="paper agentSummary split mb">
        <div>
          <h3>
            <Bot size={22} />{" "}
            {counts.final
              ? "Attendance settled"
              : "Waiting for final attendance"}
          </h3>
          <p>
            {counts.final
              ? counts.result.attendance +
                " · " +
                counts.result.beds +
                " · " +
                counts.result.drivers +
                " · " +
                counts.result.surfers
              : counts.wait +
                ". The agent will count beds, drivers and boards when everyone has confirmed or declined."}
          </p>
        </div>
        <Jump to="People">Review people</Jump>
      </section>
      <section className="paper">
        <div className="filters">
          {["My tasks", "All tasks", "Agent", "Unassigned", ...stages].map(
            (f) => (
              <button
                aria-pressed={active === f}
                key={f}
                onClick={() => select(f)}
              >
                {f}
              </button>
            ),
          )}
        </div>
        <p className="mb">
          {active === "Agent"
            ? "These steps update automatically from the People tab. Ted is included in each activity."
            : active === "My tasks"
              ? "Your tasks and the steps you own on other people’s jobs."
              : "Claim a task or assign individual steps. Tick each step as you go."}
        </p>
        <TaskRows
          key={active}
          rows={rows}
          personal={active === "My tasks"}
          agentOnly={active === "Agent"}
        />
      </section>
      {adding && (
        <EditTask
          task={{
            id: "",
            owner: "",
            name: "",
            priority: "Normal",
            status: "To do",
            due: "",
            notes: "",
            steps: [],
          }}
          close={() => {
            select("All tasks");
            set(false);
          }}
        />
      )}
    </>
  );
}

export function PollCard({
  poll,
  compact = false,
}: {
  poll: Poll;
  compact?: boolean;
}) {
  const { plan, save, me, busy } = useApp();
  const [result, set] = useState("");
  const votes = Object.entries(poll.votes);
  const update = (data: Partial<Poll>, action: string) =>
    save({ polls: put(plan.polls, { ...poll, ...data }) }, action);
  return (
    <div className="stack">
      <div>
        <h3>{poll.name}</h3>
        <p>
          {poll.result
            ? "Decided · " + poll.result
            : votes.length + " of 5 voted · Choose one option"}
        </p>
      </div>
      {poll.options.map((o) => {
        const supporters = votes
          .filter(([, v]) => v === o)
          .map(([name]) => name);
        const mine = poll.votes[me] === o;
        return (
          <button
            key={o}
            className="vote split"
            aria-pressed={mine}
            disabled={!!poll.result || busy}
            onClick={() =>
              update(
                { votes: toggleVote(poll.votes, me, o) },
                "voted on a decision",
              )
            }
          >
            <span>
              {o}
              <small>{supporters.join(", ")}</small>
            </span>
            <span className="inline">
              {mine && <Check size={16} />}
              {supporters.length}
            </span>
          </button>
        );
      })}
      {!compact && (
        <div className="inline">
          {poll.result ? (
            <button
              className="outline"
              onClick={() => update({ result: "" }, "reopened a decision")}
            >
              Reopen vote
            </button>
          ) : (
            <>
              <select
                aria-label="Final choice"
                value={result}
                onChange={(e) => set(e.target.value)}
              >
                <option value="">Final choice…</option>
                {poll.options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
              <button
                className="primary"
                disabled={!result || busy}
                onClick={() => update({ result }, "closed a vote")}
              >
                Lock decision
              </button>
            </>
          )}
          <button
            className="danger"
            onClick={() => {
              if (confirm("Delete this decision and its votes?"))
                void save(
                  { polls: plan.polls.filter((p) => p.id !== poll.id) },
                  "removed a decision",
                );
            }}
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
export function Decisions() {
  const { plan, save } = useApp();
  const [adding, set] = useState(false);
  const [name, title] = useState("");
  const [options, choices] = useState(["", ""]);
  return (
    <>
      <Heading
        title="Decisions"
        intro="One vote per organiser. Change your vote until the decision is locked."
      >
        <Add
          onClick={() => {
            title("");
            choices(["", ""]);
            set(true);
          }}
        >
          New vote
        </Add>
      </Heading>
      <div className="columns">
        {plan.polls.map((poll) => (
          <section className="paper" key={poll.id}>
            <PollCard poll={poll} />
          </section>
        ))}
      </div>
      {!plan.polls.length && (
        <p>No votes yet. Add a question to get started.</p>
      )}
      {adding && (
        <Editor
          title="New vote"
          button="Open vote"
          close={() => set(false)}
          submit={() =>
            save(
              {
                polls: put<Poll>(plan.polls, {
                  id: "",
                  name,
                  options: options.filter((o) => o.trim()),
                  votes: {},
                  result: "",
                }),
              },
              "opened a vote",
            )
          }
        >
          <TextField label="Question" required value={name} onChange={title} />
          {options.map((v, i) => (
            <TextField
              key={i}
              label={"Option " + (i + 1)}
              required={i < 2}
              value={v}
              onChange={(o) =>
                choices(options.map((s, j) => (i === j ? o : s)))
              }
            />
          ))}
          {options.length < 10 && (
            <button
              type="button"
              className="jump"
              onClick={() => choices([...options, ""])}
            >
              <Plus size={16} />
              Another option
            </button>
          )}
        </Editor>
      )}
    </>
  );
}
