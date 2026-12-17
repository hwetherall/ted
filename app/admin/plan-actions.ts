"use server";

import { applyChange, type Plan } from "@/lib/planner/model";
import { currentOrganiser, loadSnapshot } from "@/lib/planner/server";
import { createServiceSupabase } from "@/lib/supabase/service";

export async function refreshPlan() {
  await currentOrganiser();
  return loadSnapshot();
}
export async function savePlan(revision: number, plan: Plan, action: string) {
  const { me } = await currentOrganiser();
  const before = await loadSnapshot();
  if (revision !== before.revision) return { conflict: true, snapshot: before };
  const snapshot = applyChange(before, plan, me, action);
  const { data, error } = await createServiceSupabase()
    .from("weekend_plan")
    .update(snapshot)
    .eq("id", true)
    .eq("revision", revision)
    .select("revision")
    .maybeSingle();
  if (error) throw Error("Could not save the change.");
  return data
    ? { conflict: false, snapshot }
    : { conflict: true, snapshot: await loadSnapshot() };
}
