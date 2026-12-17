import { useState } from "react";
import { ArrowUpRight, Check, Heart, Pencil } from "lucide-react";
import { formatAud as aud } from "@/lib/money";
import { toggleVote, bases, type Cost, type House } from "@/lib/planner/model";
import { readListing, listingLabel } from "@/lib/planner/listing";
import {
  Add,
  Choice,
  Editor,
  Heading,
  Jump,
  Notes,
  NumberField,
  put,
  TextField,
  Tick,
  useApp,
} from "./shared";
import { Headcount } from "./people";

function PriceEditor({ close }: { close: () => void }) {
  const { plan, save } = useApp();
  const [price, set] = useState(plan.price);
  return (
    <Editor
      title="Proposed contribution"
      close={close}
      submit={() => save({ price }, "changed the proposed contribution")}
    >
      <NumberField label="AUD per payer" money value={price} onChange={set} />
      <p>This only changes forecast income. Nothing is charged.</p>
    </Editor>
  );
}
function CostEditor({ cost, close }: { cost: Cost; close: () => void }) {
  const { plan, save } = useApp();
  const [edit, set] = useState(cost);
  return (
    <Editor
      title={cost.id ? "Edit cost" : "Add cost"}
      close={close}
      submit={() =>
        save({ costs: put(plan.costs, edit) }, "updated the budget")
      }
      remove={
        cost.id && cost.id !== "house"
          ? () =>
              save(
                { costs: plan.costs.filter((c) => c.id !== cost.id) },
                "removed a cost",
              )
          : undefined
      }
    >
      <TextField
        label="Expense"
        required
        value={edit.name}
        onChange={(name) => set({ ...edit, name })}
      />
      {cost.id !== "house" && (
        <Choice
          label="Cost type"
          value={edit.basis}
          options={bases}
          onChange={(basis) => set({ ...edit, basis })}
        />
      )}
      <NumberField
        label="Amount (AUD)"
        money
        value={edit.amount}
        onChange={(amount) => set({ ...edit, amount })}
      />
      <Tick
        label="Estimate only"
        value={edit.estimate}
        onChange={(estimate) => set({ ...edit, estimate })}
      />
    </Editor>
  );
}
export function Budget() {
  const { plan, budget: b, go } = useApp();
  const [cost, set] = useState<Cost | null>(null);
  const [price, show] = useState(false);
  return (
    <>
      <Heading
        title="The budget"
        intro="AUD · Forecast only. Everyone chips in for Ted. Pub meals, pub drinks and transport are self-funded."
      >
        <Add
          onClick={() =>
            set({ id: "", name: "", amount: 0, basis: "Fixed", estimate: true })
          }
        >
          Add cost
        </Add>
      </Heading>
      <section className="paper mb">
        <Headcount />
      </section>
      <div className="columns finance">
        <section className="paper">
          {["Fixed costs", "Marginal costs"].map((name, i) => (
            <div className="costGroup" key={name}>
              <div className="split subhead">
                <h2>{name}</h2>
                <strong>{aud(i ? b.total - b.fixed : b.fixed)}</strong>
              </div>
              {b.lines
                .filter((r) => (r.basis === "Fixed") === !i)
                .map((r) => {
                  const house = r.id === "house" && b.house;
                  return (
                    <button
                      className="line"
                      key={r.id}
                      onClick={() => (house ? go("Houses") : set(r))}
                    >
                      <span className="grow">
                        <strong>{house ? house.name : r.name}</strong>
                        <small>
                          {house
                            ? "Shortlisted house"
                            : r.estimate
                              ? "Estimate"
                              : "Confirmed"}{" "}
                          ·{" "}
                          {i
                            ? r.qty +
                              " × " +
                              aud(r.amount) +
                              " " +
                              r.basis.toLowerCase()
                            : "Fixed"}
                        </small>
                      </span>
                      <b>{aud(r.total)}</b>
                      <Pencil size={15} />
                    </button>
                  );
                })}
            </div>
          ))}
          <div className="split sum">
            <h3>Total expenses</h3>
            <h3>{aud(b.total)}</h3>
          </div>
        </section>
        <div className="stack">
          <section className="paper forest stack">
            <span className="kicker">Break-even per payer</span>
            <div className="big">
              {b.share === null ? "No payers" : aud(b.share)}
            </div>
            <p>
              {b.share === null
                ? "Add attendees to split the costs."
                : b.share === 60000
                  ? "Exactly on the $600 target"
                  : b.share < 60000
                    ? aud(60000 - b.share) + " under the $600 target"
                    : aud(b.share - 60000) + " above the $600 target"}{" "}
              · Ted pays $0
            </p>
            <div className="split">
              <h2>Forecast P&amp;L</h2>
              <button className="jump" onClick={() => show(true)}>
                Edit price <Pencil size={14} />
              </button>
            </div>
            <div className="split">
              <span>
                {b.payers} × {aud(plan.price)}
              </span>
              <strong>{aud(b.income)}</strong>
            </div>
            <div className="split">
              Expenses<strong>{aud(b.total)}</strong>
            </div>
            <div className="split sum">
              <b>{b.net < 0 ? "Shortfall" : "Surplus"}</b>
              <h3>{aud(b.net)}</h3>
            </div>
          </section>
          <section className="paper stack">
            <h3>Room for the house</h3>
            <p>
              {b.houseLimit > 0
                ? "Spend up to " +
                  aud(b.houseLimit) +
                  " for both nights to stay within $600 per payer."
                : "Other expenses already use the full allowance."}
            </p>
            <Jump to="Houses">Compare houses</Jump>
          </section>
        </div>
      </div>
      {cost && <CostEditor cost={cost} close={() => set(null)} />}
      {price && <PriceEditor close={() => show(false)} />}
    </>
  );
}

function HouseEditor({ house, close }: { house: House; close: () => void }) {
  const { plan, save } = useApp();
  const [edit, set] = useState(house);
  const suggestion = listingLabel(edit.url);
  const savedName = edit.name.trim() || suggestion;
  const [text, paste] = useState("");
  const [parsed, mark] = useState(false);
  function fill() {
    const parts = readListing(text);
    set({
      ...edit,
      name: edit.name || parts.name || "",
      url: edit.url || parts.url || "",
      capacity: edit.capacity || parts.capacity,
      price: edit.price || parts.price,
      beds: edit.beds || parts.beds,
      bedrooms: edit.bedrooms || parts.bedrooms,
    });
    mark(true);
  }
  return (
    <Editor
      title={house.id ? "Edit house" : "Shortlist a house"}
      close={close}
      submit={() =>
        save(
          {
            houses: put(plan.houses, { ...edit, name: savedName }),
            selected:
              house.id === plan.selected && !edit.price ? "" : plan.selected,
          },
          "updated the house shortlist",
        )
      }
      remove={
        house.id
          ? () =>
              save(
                {
                  houses: plan.houses.filter((h) => h.id !== house.id),
                  selected: plan.selected === house.id ? "" : plan.selected,
                },
                "removed a house",
              )
          : undefined
      }
    >
      <label>
        Airbnb or property link
        <input
          type="url"
          placeholder="https://www.airbnb.com.au/rooms/…"
          required={!edit.name.trim()}
          maxLength={2048}
          value={edit.url}
          onChange={(e) => {
            const url = e.target.value.trim();
            set({
              ...edit,
              url,
              name: edit.name === listingLabel(edit.url) ? "" : edit.name,
            });
          }}
          onPaste={(e) => {
            const link = readListing(e.clipboardData.getData("text")).url;
            if (link) {
              e.preventDefault();
              set({
                ...edit,
                url: link,
                name: edit.name === listingLabel(edit.url) ? "" : edit.name,
              });
            }
          }}
        />
      </label>
      <label>
        Property name
        <input
          placeholder={suggestion || "Give the house a name"}
          maxLength={160}
          value={edit.name}
          onChange={(e) => set({ ...edit, name: e.target.value })}
        />
      </label>
      <p>
        A link is enough to start. You can edit the name, price and details
        later.
      </p>
      <details className="extras">
        <summary>Price, capacity & listing details</summary>
        <div className="stack">
          <div>
            <Notes
              label="Paste listing text to fill details (optional)"
              value={text}
              onChange={(v) => {
                paste(v);
                mark(false);
              }}
            />
            <button
              type="button"
              className="jump"
              disabled={!text}
              onClick={fill}
            >
              Fill from text
            </button>
            {parsed && (
              <p>
                Check the details and total including fees. Links alone won’t
                fetch listing data.
              </p>
            )}
          </div>
          <div className="pair" key={String(parsed)}>
            <NumberField
              label="Two nights (AUD)"
              money
              optional
              min={0.01}
              value={edit.price}
              onChange={(price) => set({ ...edit, price })}
            />
            <NumberField
              label="Max guests"
              optional
              min={1}
              value={edit.capacity}
              onChange={(capacity) => set({ ...edit, capacity })}
            />
            <NumberField
              optional
              label="Bedrooms"
              value={edit.bedrooms}
              onChange={(bedrooms) => set({ ...edit, bedrooms })}
            />
            <NumberField
              optional
              label="Beds"
              value={edit.beds}
              onChange={(beds) => set({ ...edit, beds })}
            />
          </div>
          <Notes
            label="Group rules, spit, parking & cancellation"
            value={edit.notes}
            onChange={(notes) => set({ ...edit, notes })}
          />
        </div>
      </details>
      {house.id && plan.selected === house.id && !edit.price && (
        <p>
          Clearing the price restores the original house allowance in Budget.
        </p>
      )}
    </Editor>
  );
}

export function Houses() {
  const { plan, save, budget: b, me } = useApp();
  const [edit, set] = useState<House | null>(null);
  const add = () =>
    set({
      id: "",
      name: "",
      url: "",
      price: 0,
      beds: 0,
      bedrooms: 0,
      capacity: 0,
      notes: "",
      votes: {},
    });
  return (
    <>
      <Heading
        title="The house"
        intro="Whole houses only · Cape Woolamai · Two nights, 2–4 April. Check group and spit-roast rules with the host."
      >
        <Add onClick={add}>Add house</Add>
      </Heading>
      <section className="paper split mb">
        <div>
          <h3>
            {b.sleepers} staying · {aud(Math.max(0, b.houseLimit))} house
            allowance
          </h3>
          <p>
            {b.house
              ? b.house.name + " is in the forecast."
              : "Using the placeholder from Budget until a house is selected."}{" "}
            Selecting a house makes no booking.
          </p>
        </div>
        <Jump to="Budget">Budget</Jump>
      </section>
      {!plan.houses.length && (
        <section className="paper empty stack">
          <h2>Find a base for the weekend</h2>
          <p>
            Paste a link to start the shortlist. Add details and vote on your
            favourites as you go.
          </p>
          <a
            className="primary"
            target="_blank"
            rel="noreferrer"
            href={
              "https://www.airbnb.com.au/s/Cape-Woolamai--Victoria--Australia/homes?checkin=2027-04-02&checkout=2027-04-04&room_types%5B%5D=Entire%20home%2Fapt&adults=" +
              b.sleepers
            }
          >
            Search Airbnb <ArrowUpRight size={16} />
          </a>
        </section>
      )}
      <div className="columns">
        {plan.houses.map((h) => {
          const mine = !!h.votes[me],
            selected = plan.selected === h.id;
          return (
            <section className="paper stack" key={h.id}>
              <div className="split">
                <h2>{h.name}</h2>
                <button className="outline" onClick={() => set(h)}>
                  Edit
                </button>
              </div>
              <div>
                <h3>
                  {h.price ? aud(h.price) + " total" : "Price pending"}
                  {h.price > 0 &&
                    b.payers > 0 &&
                    " · " + aud(Math.ceil(h.price / b.payers)) + " per payer"}
                </h3>
                <p>
                  {[
                    h.capacity && h.capacity + " guests",
                    h.bedrooms && h.bedrooms + " bedrooms",
                    h.beds && h.beds + " beds",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {h.capacity > 0 && h.capacity < b.sleepers && (
                <span className="danger">
                  Short by {b.sleepers - h.capacity} places
                </span>
              )}
              {h.notes && <p>{h.notes}</p>}
              {h.url && (
                <a
                  className="jump"
                  href={h.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  View listing <ArrowUpRight size={15} />
                </a>
              )}
              <div className="split flex-wrap">
                <button
                  className="outline"
                  aria-pressed={mine}
                  onClick={() =>
                    save(
                      {
                        houses: put(plan.houses, {
                          ...h,
                          votes: toggleVote(h.votes, me, "yes"),
                        }),
                      },
                      "voted on a house",
                    )
                  }
                >
                  <Heart size={16} fill={mine ? "currentColor" : "none"} />{" "}
                  {Object.values(h.votes).filter(Boolean).length} votes
                </button>
                {h.price === 0 ? (
                  <button className="outline" onClick={() => set(h)}>
                    Add details
                  </button>
                ) : (
                  <button
                    className={selected ? "outline" : "primary"}
                    onClick={() =>
                      save(
                        { selected: selected ? "" : h.id },
                        "updated the house forecast",
                      )
                    }
                  >
                    {selected ? (
                      <>
                        <Check size={16} />
                        In budget · Undo
                      </>
                    ) : (
                      "Use in budget"
                    )}
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {edit && <HouseEditor house={edit} close={() => set(null)} />}
    </>
  );
}
