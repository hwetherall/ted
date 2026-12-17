import { redirect } from "next/navigation";
import { hasSupabaseConfig } from "@/lib/config";
import Planner from "@/components/planner/planner";
import { initialSnapshot } from "@/lib/planner/seed";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  if (
    process.env.NODE_ENV === "development" &&
    (!hasSupabaseConfig() || (await searchParams).preview === "1")
  ) {
    return <Planner initial={initialSnapshot()} me="Harry" preview />;
  }
  redirect("/admin");
}
