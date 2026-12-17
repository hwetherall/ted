import Planner from "@/components/planner/planner";
import { currentOrganiser, loadSnapshot } from "@/lib/planner/server";
export default async function AdminDashboard() {
  const { me, emails } = await currentOrganiser();
  return <Planner initial={await loadSnapshot()} me={me} emails={emails} />;
}
