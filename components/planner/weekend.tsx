import { useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  House as HouseIcon,
  MapPin,
  Users,
  Vote,
  ArrowRight,
  Flag,
  MoveUp,
  MoveDown,
} from "lucide-react";
import { formatAud } from "@/lib/money";
import { bookings, days, type Activity } from "@/lib/planner/model";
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
  type Page,
} from "./shared";
import { outstandingFor } from "@/lib/planner/tasks";
import { TaskRows, PollCard } from "./jobs";

function DaysLeft() {
  const [left] = useState(() => {
    const now = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Australia/Melbourne",
    }).format(new Date());
    return Math.max(0, (Date.parse("2027-04-02") - Date.parse(now)) / 86400000);
  });
  return <span suppressHydrationWarning>{left} days to go</span>;
}
function Art({ day }: { day: number }) {
  return (
    <span
      className="dayArt"
      aria-hidden="true"
      style={{ backgroundPosition: day * 50 + "% center" }}
    />
  );
}
export function Overview() {
  const { plan, budget, go, history, me } = useApp();
  const pending = plan.tasks.filter((t) => t.status !== "Done");
  const personal = pending.filter((t) => outstandingFor(t, me));
  const poll = plan.polls.find((p) => !p.result);
  const stats = [
    {
      icon: Users,
      title: "Headcount",
      value: budget.heads,
      detail: "expected",
      page: "People",
    },
    {
      icon: ClipboardCheck,
      title: "Tasks",
      value: pending.length,
      detail: "open",
      page: "Tasks",
    },
    {
      icon: HouseIcon,
      title: "Accommodation",
      value: budget.house ? "Selected" : plan.houses.length || "TBD",
      detail: budget.house ? "" : plan.houses.length ? "shortlisted" : "",
      page: "Houses",
    },
    {
      icon: Vote,
      title: "Decisions",
      value: plan.polls.filter((p) => !p.result).length,
      detail: "open",
      page: "Decisions",
    },
  ] as const;
  return (
    <div className="overview">
      <section className="hero">
        <span className="stamp">
          <i /> Proposed
        </span>
        <h1>Ted’s Bucks</h1>
        <div className="location">
          <MapPin size={20} />
          Phillip Island, VIC
        </div>
        <div className="date">
          <CalendarDays size={18} />
          2–4 April 2027 <b /> <DaysLeft />
        </div>
      </section>
      <section className="paper welcome split">
        <div>
          <h2>Hey {me.split(" ")[0]}, welcome to Ted’s Bucks.</h2>
          <p>
            We’re still at the proposal stage, so expect the plans to change.
            For now, claim a task, fill in the details and tick off each step.
            We’ll sort the budget later.
          </p>
        </div>
        <button className="primary" onClick={() => go("Tasks")}>
          {personal.length ? "View my tasks" : "Find a task"}
          <ArrowRight size={17} />
        </button>
      </section>
      <section className="stats" aria-label="Planning summary">
        {stats.map(({ icon: Icon, title, value, detail, page }) => (
          <button
            key={page}
            className="paper metric"
            onClick={() => go(page as Page)}
          >
            <span className="iconBox">
              <Icon strokeWidth={1.8} />
            </span>
            <span>
              <span className="kicker">{title}</span>
              <span className="metricValue">
                {value} <small>{detail}</small>
              </span>
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
      </section>
      <div className="columns">
        <section className="paper">
          <div className="split subhead">
            <h2>The weekend</h2>
            <Jump to="Weekend">Full itinerary</Jump>
          </div>
          {days.map((day, i) => {
            const events = plan.agenda.filter(
              (a) => a.day === i && a.status !== "Cancelled",
            );
            return (
              <button
                key={day}
                className="line dayRow"
                onClick={() => go("Weekend")}
              >
                <Art day={i} />
                <span>
                  <strong>
                    {day} <small>{i + 2} Apr</small>
                  </strong>
                  <span className="muted">
                    {events.map((a) => a.name).join(" · ") || "Open day"}
                  </span>
                </span>
                <ChevronRight size={18} />
              </button>
            );
          })}
        </section>
        <section className="paper">
          <div className="split subhead">
            <h2>{personal.length ? "My tasks" : "Things to sort"}</h2>
            <Jump to="Tasks">Tasks</Jump>
          </div>
          <TaskRows
            compact
            personal={!!personal.length}
            rows={(personal.length ? personal : pending).slice(0, 4)}
          />
        </section>
        {poll && (
          <section className="paper">
            <div className="split subhead">
              <h2>Up for a vote</h2>
              <Jump to="Decisions">Decisions</Jump>
            </div>
            <PollCard poll={poll} compact />
          </section>
        )}
        <section className="paper">
          <div className="split subhead">
            <h2>Committee notes</h2>
            <Flag size={20} />
          </div>
          {history.slice(0, 5).map((item) => (
            <div className="line" key={item.at}>
              <div>
                <strong>{item.by}</strong> {item.action}
                <p>
                  {new Date(item.at).toLocaleString("en-AU", {
                    timeZone: "Australia/Melbourne",
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}{" "}
                  Melbourne
                </p>
              </div>
            </div>
          ))}
          {!history.length && (
            <p>
              All five groomsmen can edit the plan. Recent changes will appear
              here. Guest access is closed.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

export function Weekend() {
  const { plan, save, budget } = useApp();
  const [edit, set] = useState<Activity | null>(null);
  function move(row: Activity, offset: number) {
    const agenda = plan.agenda.slice();
    const group = agenda.filter((a) => a.day === row.day);
    const pos = agenda.indexOf(row),
      other = agenda.indexOf(group[group.indexOf(row) + offset]);
    if (other < 0) return;
    [agenda[pos], agenda[other]] = [agenda[other], agenda[pos]];
    void save({ agenda }, "reordered the itinerary");
  }
  return (
    <>
      <Heading
        title="The weekend"
        intro="Proposed itinerary · All times local to Phillip Island."
      >
        <Add
          onClick={() =>
            set({
              id: "",
              day: 0,
              name: "",
              time: "",
              location: "",
              owner: "",
              notes: "",
              url: "",
              status: "Proposed",
            })
          }
        >
          Add activity
        </Add>
      </Heading>
      <div className="stack">
        {days.map((day, i) => {
          const events = plan.agenda.filter((a) => a.day === i);
          return (
            <section className="paper" key={day}>
              <div className="dayRow subhead">
                <Art day={i} />
                <div>
                  <span className="kicker">{i + 2} April</span>
                  <h2>{day}</h2>
                </div>
              </div>
              {events.map((row, index) => {
                const cost = budget.lines.find((line) => line.id === row.id);
                return (
                  <div className="line event" key={row.id}>
                    <b>{row.time}</b>
                    <div className="grow">
                      <h3>{row.name}</h3>
                      <p>{row.notes}</p>
                      <div className="inline">
                        {row.location && (
                          <a
                            className="jump"
                            target="_blank"
                            rel="noreferrer"
                            href={
                              "https://www.google.com/maps/search/?api=1&query=" +
                              encodeURIComponent(
                                row.location + ", Phillip Island VIC",
                              )
                            }
                          >
                            <MapPin size={14} />
                            {row.location}
                          </a>
                        )}
                        {row.url && (
                          <a
                            className="jump"
                            href={row.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Supplier <ArrowUpRight size={14} />
                          </a>
                        )}
                        {cost && (
                          <span>
                            {formatAud(cost.amount)} {cost.basis.toLowerCase()}
                          </span>
                        )}
                      </div>
                      <span className="tag">{row.status}</span> {row.owner}
                    </div>
                    <div className="inline">
                      <button
                        disabled={!index}
                        onClick={() => move(row, -1)}
                        aria-label={"Move " + row.name + " up"}
                      >
                        <MoveUp size={16} />
                      </button>
                      <button
                        disabled={index === events.length - 1}
                        onClick={() => move(row, 1)}
                        aria-label={"Move " + row.name + " down"}
                      >
                        <MoveDown size={16} />
                      </button>
                      <button className="outline" onClick={() => set(row)}>
                        Edit
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
      {edit && (
        <Editor
          title={edit.id ? "Edit activity" : "Add activity"}
          close={() => set(null)}
          remove={
            edit.id
              ? () =>
                  save(
                    { agenda: plan.agenda.filter((r) => r.id !== edit.id) },
                    "removed an activity",
                  )
              : undefined
          }
          submit={() =>
            save({ agenda: put(plan.agenda, edit) }, "updated the itinerary")
          }
        >
          <TextField
            label="Activity"
            value={edit.name}
            required
            onChange={(name) => set({ ...edit, name })}
          />
          <div className="pair">
            <Choice
              label="Day"
              value={days[edit.day]}
              options={days}
              onChange={(v) => set({ ...edit, day: days.indexOf(v) })}
            />
            <TextField
              label="Time or part of day"
              value={edit.time}
              required
              onChange={(time) => set({ ...edit, time })}
            />
          </div>
          <TextField
            label="Location"
            value={edit.location}
            onChange={(location) => set({ ...edit, location })}
          />
          <TextField
            label="Supplier link"
            type="url"
            max={2048}
            value={edit.url}
            onChange={(url) => set({ ...edit, url })}
          />
          <div className="pair">
            <Owner
              value={edit.owner}
              onChange={(owner) => set({ ...edit, owner })}
            />
            <Choice
              label="Booking status"
              options={bookings}
              value={edit.status}
              onChange={(status) => set({ ...edit, status })}
            />
          </div>
          <Notes
            value={edit.notes}
            onChange={(notes) => set({ ...edit, notes })}
          />
          <p>Update Budget separately if your costs change.</p>
        </Editor>
      )}
    </>
  );
}
