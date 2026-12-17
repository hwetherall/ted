import "server-only";
import { createServiceSupabase } from "@/lib/supabase/service";
import { allowedGroomsmen, requireAdmin } from "@/lib/auth/admin";
import {
  committee,
  planSchema,
  restoreSnapshot,
  type Snapshot,
  type Guest,
} from "./model";
import { initialSnapshot, newGuest } from "./seed";

export async function currentOrganiser() {
  const { user } = await requireAdmin();
  const emails = allowedGroomsmen();
  const me = committee[emails.indexOf(user.email!.toLowerCase())];
  if (!me) throw Error("Unknown committee member");
  return { me, emails };
}

export async function loadSnapshot(): Promise<Snapshot> {
  const db = createServiceSupabase();
  const read = () =>
    db
      .from("weekend_plan")
      .select("revision,plan,history")
      .eq("id", true)
      .maybeSingle();
  const existing = await read();
  if (existing.error)
    throw Error(
      "Could not load the private plan. Check the planning migration.",
    );
  if (existing.data) return restoreSnapshot(existing.data);
  // Copy the pre-planning roster once. No edits flow to the old guest-facing tables.
  const [roster, sheet] = await Promise.all([
    db
      .from("punters")
      .select(
        "id,full_name,nickname,email,phone,rsvp_status,dietary_notes,organiser_note",
      )
      .eq("party_role", "guest"),
    db
      .from("ted_submissions")
      .select("id,full_name,nickname,email,phone,note")
      .eq("party_role", "guest")
      .eq("status", "new"),
  ]);
  if (roster.error || sheet.error)
    throw Error("Could not read the existing roster.");
  const emails = allowedGroomsmen();
  const guests: Guest[] = [...roster.data, ...sheet.data]
    .filter((r) => !r.email || !emails.includes(r.email.toLowerCase()))
    .map((r) => ({
      ...newGuest(),
      id: r.id,
      name: r.full_name,
      nickname: r.nickname || "",
      phone: r.phone || "",
      email: r.email || "",
      notes: ("organiser_note" in r ? r.organiser_note : r.note) || "",
      diet: "dietary_notes" in r ? r.dietary_notes || "" : "",
      status: !("rsvp_status" in r)
        ? "Maybe"
        : r.rsvp_status === "yes"
          ? "Confirmed"
          : r.rsvp_status === "no"
            ? "Declined"
            : "Maybe",
    }));
  const first = initialSnapshot(guests);
  if (!planSchema.safeParse(first.plan).success)
    throw Error(
      "Check the original roster for invalid guest details before importing.",
    );
  const { error } = await db
    .from("weekend_plan")
    .insert({ id: true, ...first });
  if (!error) return first;
  if (error.code === "23505") {
    const retry = await read();
    if (retry.data) return restoreSnapshot(retry.data);
  }
  throw Error("Could not initialise the plan.");
}
