import { hasSupabaseConfig } from "@/lib/config";
import { adminLoginAction } from "./actions";
import { Brand } from "@/components/planner/brand";

export const metadata = { title: "Committee sign-in" };

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  return (
    <main className="planner signin">
      <div className="paper stack">
        <Brand />
        <div>
          <span className="kicker">Private committee</span>
          <h1>Welcome back</h1>
          <p>Enter your organiser email for a one-time sign-in link.</p>
        </div>
        {params.sent && (
          <p role="status">
            If you’re on the committee, check your inbox and open the link in
            this browser.
          </p>
        )}
        {params.error && (
          <p role="alert">
            Couldn’t sign you in. Check your committee email or request a fresh
            link.
          </p>
        )}
        {!hasSupabaseConfig() && (
          <p>Organiser sign-in is awaiting Supabase setup.</p>
        )}
        <form action={adminLoginAction} className="stack">
          <label>
            Email address
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
          </label>
          <button className="primary" disabled={!hasSupabaseConfig()}>
            Send sign-in link
          </button>
        </form>
      </div>
    </main>
  );
}
