import { responsibilities } from "@/lib/planner/workflow";
import { useState } from "react";
import { ChevronRight, Minus, Plus } from "lucide-react";
import {
  attendance,
  committee,
  type Guest,
  type Plan,
} from "@/lib/planner/model";
import { newGuest } from "@/lib/planner/seed";
import {
  Add,
  Choice,
  Editor,
  Heading,
  initials,
  Notes,
  NumberField,
  put,
  TextField,
  Tick,
  useApp,
} from "./shared";

export function Headcount() {
  const { plan, budget, save, busy } = useApp();
  const step = (by: number) =>
    save({ extra: plan.extra + by }, "adjusted the headcount");
  return (
    <div className="split counter">
      <div>
        <h3>
          {budget.heads} expected · {budget.payers} paying
        </h3>
        <p>Includes Ted and {plan.extra} unnamed guests.</p>
      </div>
      <div className="inline">
        <button
          className="outline"
          disabled={busy || !plan.extra}
          aria-label="Remove unnamed guest"
          onClick={() => step(-1)}
        >
          <Minus size={16} />
        </button>
        <b>{plan.extra}</b>
        <button
          className="outline"
          disabled={busy || plan.extra >= 200}
          aria-label="Add unnamed guest"
          onClick={() => step(1)}
        >
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}
function Participation({
  row,
  change,
}: {
  row: Plan["members"][number];
  change: (v: Partial<Plan["members"][number]>) => void;
}) {
  return (
    <>
      <div className="pair">
        <Choice
          label="Attendance"
          options={attendance}
          value={row.status}
          onChange={(status) => change({ status })}
        />
        <NumberField
          label="Car seats incl. driver"
          value={row.seats}
          onChange={(seats) => change({ seats })}
        />
      </div>
      <div className="inline">
        <Tick
          label="Karting"
          value={row.kart}
          onChange={(kart) => change({ kart })}
        />
        <Tick
          label="Surfing"
          value={row.surf}
          onChange={(surf) => change({ surf })}
        />
      </div>
      <Notes
        label="Private notes"
        value={row.notes}
        onChange={(notes) => change({ notes })}
      />
    </>
  );
}
function GuestEditor({ guest, close }: { guest: Guest; close: () => void }) {
  const { plan, save } = useApp();
  const [row, set] = useState(guest);
  const [replace, toggle] = useState(false);
  const patch = (values: Partial<Guest>) => set({ ...row, ...values });
  return (
    <Editor
      title={guest.id ? "Edit guest" : "Add guest"}
      close={close}
      button={guest.id ? "Save changes" : "Add guest"}
      submit={() =>
        save(
          {
            guests: put(plan.guests, row),
            extra: Math.max(0, plan.extra - Number(replace)),
          },
          "updated the guest list",
        )
      }
      remove={
        guest.id
          ? () =>
              save(
                { guests: plan.guests.filter((g) => g.id !== guest.id) },
                "removed a guest",
              )
          : undefined
      }
    >
      <div className="pair">
        <TextField
          label="Full name"
          required
          value={row.name}
          onChange={(name) => patch({ name })}
        />
        <TextField
          label="Nickname"
          value={row.nickname}
          onChange={(nickname) => patch({ nickname })}
        />
        <TextField
          label="Email"
          type="email"
          value={row.email}
          onChange={(email) => patch({ email })}
        />
        <TextField
          label="Mobile"
          type="tel"
          value={row.phone}
          onChange={(phone) => patch({ phone })}
        />
      </div>
      {!guest.id && plan.extra > 0 && (
        <Tick
          label="Replace one unnamed guest in the forecast"
          value={replace}
          onChange={toggle}
        />
      )}
      <div className="inline">
        <Tick
          label="Already invited"
          value={row.invited}
          onChange={(invited) => patch({ invited })}
        />
        <Tick
          label="Staying overnight"
          value={row.stay}
          onChange={(stay) => patch({ stay })}
        />
      </div>
      <TextField
        label="Dietary needs"
        value={row.diet}
        onChange={(diet) => patch({ diet })}
      />
      <Participation row={row} change={patch} />
    </Editor>
  );
}
function MemberEditor({ index, close }: { index: number; close: () => void }) {
  const { plan, save, emails } = useApp();
  const [member, set] = useState(plan.members[index]);
  return (
    <Editor
      title={committee[index]}
      close={close}
      submit={() =>
        save(
          { members: plan.members.map((m, i) => (i === index ? member : m)) },
          "updated committee details",
        )
      }
    >
      <p>Full admin access · {emails[index] || "Committee member"}</p>
      {index === 2 ? (
        <>
          <p>
            Sam is helping organise and won’t be attending. He is excluded from
            the forecast.
          </p>
          <Notes
            label="Private notes"
            value={member.notes}
            onChange={(notes) => set({ ...member, notes })}
          />
        </>
      ) : (
        <Participation
          row={member}
          change={(patch) => set({ ...member, ...patch })}
        />
      )}
    </Editor>
  );
}
export function People() {
  const { plan, budget } = useApp();
  const [edit, set] = useState<Guest | null>(null);
  const [index, select] = useState<number | null>(null);
  const [query, search] = useState("");
  const [filter, choose] = useState("All");
  const guests = plan.guests.filter(
    (g) =>
      [g.name, g.email, g.nickname, g.phone].some((s) =>
        s.toLowerCase().includes(query.toLowerCase()),
      ) &&
      (filter === "All" || g.status === filter),
  );
  return (
    <>
      <Heading
        title="The muster"
        intro="Expected and confirmed people count towards costs. Invitations stay off."
      >
        <Add onClick={() => set(newGuest())}>Add guest</Add>
      </Heading>
      <section className="paper mb">
        <Headcount />
        <p>
          {budget.sleepers} staying · {budget.drivers} karting ·{" "}
          {budget.surfers} surfing · {budget.seats} car seats offered
        </p>
      </section>
      <div className="columns">
        <section className="paper">
          <div className="split subhead">
            <h2>Guests ({plan.guests.length})</h2>
            <span className="tag">
              {plan.guests.filter((g) => g.invited).length} invited
            </span>
          </div>
          <div className="pair mb">
            <input
              type="search"
              value={query}
              aria-label="Search guests"
              placeholder="Search guests"
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Filter guests"
              value={filter}
              onChange={(e) => choose(e.target.value)}
            >
              {["All", ...attendance].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </div>
          {!guests.length && (
            <p>
              {plan.guests.length
                ? "No matches."
                : "Planning for 12–15 possible guests in addition to the committee and Ted. Add names as you get them from Messenger."}
            </p>
          )}
          {guests.map((g) => (
            <button key={g.id} className="line" onClick={() => set(g)}>
              <span className="grow">
                <strong>{g.name}</strong>
                <small>
                  {g.nickname && g.nickname + " · "}
                  {g.invited ? "Invited" : "On list"}
                </small>
              </span>
              <span className="tag">{g.status}</span>
              <ChevronRight size={16} />
            </button>
          ))}
        </section>
        <section className="paper">
          <h2 className="subhead">The committee</h2>
          {committee.map((name, i) => (
            <button key={name} className="line" onClick={() => select(i)}>
              <span className="avatar">{initials(name)}</span>
              <span className="grow">
                <strong>{name}</strong>
                <small>{responsibilities[name]}</small>
              </span>
              <span className="tag">
                {i === 2 ? "Not attending" : plan.members[i].status}
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
          <div className="line">
            <span className="avatar">T</span>
            <span className="grow">
              <strong>Ted</strong>
              <small>Groom · No access</small>
            </span>
            <span className="tag">Covered</span>
          </div>
        </section>
      </div>
      {edit && (
        <GuestEditor
          guest={edit}
          close={() => {
            set(null);
            search("");
            choose("All");
          }}
        />
      )}
      {index !== null && (
        <MemberEditor index={index} close={() => select(null)} />
      )}
    </>
  );
}
