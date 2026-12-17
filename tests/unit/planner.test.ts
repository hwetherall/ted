import { describe, it, expect } from "vitest";
import { applyChange, forecast, planSchema } from "@/lib/planner/model";
import { initialSnapshot, newGuest } from "@/lib/planner/seed";
import { readListing } from "@/lib/planner/listing";

describe("committee forecasts", () => {
  it("counts the groom once, with his share covered by 11 payers", () => {
    const { plan } = initialSnapshot();
    expect(planSchema.safeParse(plan).success).toBe(true);
    expect(forecast(plan)).toMatchObject({
      heads: 12,
      payers: 11,
      fixed: 258000,
      total: 612000,
      income: 660000,
      net: 48000,
      share: 55637,
      houseLimit: 288000,
    });
    expect(plan.members[2].status).toBe("Declined");
    plan.members[2].status = "Expected";
    expect(planSchema.safeParse(plan).success).toBe(false);
  });
  it("changes only marginal costs for a new guest and respects activity opt-outs", () => {
    const { plan } = initialSnapshot();
    plan.guests.push({ ...newGuest(), name: "Test", id: "1" });
    expect(forecast(plan)).toMatchObject({
      heads: 13,
      payers: 12,
      fixed: 258000,
      total: 641500,
    });
    Object.assign(plan.guests[0], {
      kart: false,
      surf: false,
      stay: false,
      seats: 4,
    });
    expect(forecast(plan)).toMatchObject({
      total: 630500,
      drivers: 12,
      surfers: 12,
      sleepers: 12,
      seats: 4,
    });
    plan.guests[0].status = "Maybe";
    expect(forecast(plan)).toMatchObject({ total: 612000, seats: 0 });
    plan.members.forEach((m) => (m.status = "Declined"));
    plan.extra = 0;
    expect(forecast(plan)).toMatchObject({ heads: 1, payers: 0, share: null });
  });
  it("replaces the two-night allowance once and restores it when deselected", () => {
    const { plan } = initialSnapshot();
    plan.houses = [
      {
        id: "a",
        name: "Test",
        url: "",
        price: 300000,
        capacity: 12,
        bedrooms: 5,
        beds: 8,
        votes: {},
        notes: "",
      },
    ];
    plan.selected = "a";
    expect(forecast(plan)).toMatchObject({ fixed: 318000, net: -12000 });
    plan.selected = "";
    expect(forecast(plan).fixed).toBe(258000);
    plan.houses[0].url = "javascript:alert(1)";
    expect(planSchema.safeParse(plan).success).toBe(false);
  });
  it("does not count nightly rates as total prices", () => {
    const text =
      "Coastal home\n12 guests · 4 bedrooms · 8 beds\n$850 AUD night";
    expect(readListing(text)).toMatchObject({
      capacity: 12,
      bedrooms: 4,
      beds: 8,
      price: 0,
    });
    expect(readListing(text + "\n$1,900.50 AUD for 2 nights").price).toBe(
      190050,
    );
  });
  it("keeps votes scoped to the current organiser", () => {
    const a = initialSnapshot();
    const [x, y] = a.plan.polls[0].options;
    const draft = structuredClone(a.plan);
    draft.polls[0].votes = { Harry: x, "Sam Brand": y };
    const b = applyChange(a, draft, "Harry", "voted");
    expect(b.plan.polls[0].votes).toEqual({ Harry: x });
    draft.polls[0].votes = { Harry: y, "Sam Brand": y };
    const c = applyChange(b, draft, "Sam Brand", "voted");
    expect(c.plan.polls[0].votes).toEqual({ Harry: x, "Sam Brand": y });
    expect(c.revision).toBe(2);
    draft.polls[0].votes = {};
    expect(
      applyChange(c, draft, "Harry", "withdrew").plan.polls[0].votes,
    ).toEqual({ "Sam Brand": y });
  });
});
