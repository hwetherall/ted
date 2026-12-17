"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, LockKeyhole, LogOut, Menu, X } from "lucide-react";
import {
  applyChange,
  forecast,
  planSchema,
  restoreSnapshot,
  type Person,
  type Plan,
  type Snapshot,
} from "@/lib/planner/model";
import { DependencyError, resolveTasks } from "@/lib/planner/workflow";
import { refreshPlan, savePlan } from "@/app/admin/plan-actions";
import { adminLogoutAction } from "@/app/admin/(protected)/actions";
import { Context, initials, pages, type Page } from "./shared";
import { Brand } from "./brand";
import { Overview, Weekend } from "./weekend";
import { People } from "./people";
import { Budget, Houses } from "./finance";
import { Tasks, Decisions } from "./jobs";

const previewKey = "ted-planning-preview-v1";
const views = { Overview, Weekend, People, Budget, Houses, Tasks, Decisions };

export default function Planner({
  initial,
  me,
  emails = [],
  preview = false,
}: {
  initial: Snapshot;
  me: Person;
  emails?: string[];
  preview?: boolean;
}) {
  const [snapshot, setSnapshot] = useState(initial);
  const [page, setPage] = useState<Page>("Overview");
  const [menu, setMenu] = useState(false);
  const [profile, setProfile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);
  const { plan, history } = snapshot;
  const budget = forecast(plan);
  const View = views[page];

  const sync = useCallback(async () => {
    if (saving.current || document.querySelector("dialog[open]")) return;
    try {
      const next: Snapshot = preview
        ? JSON.parse(localStorage.getItem(previewKey) || "null")
        : await refreshPlan();
      if (next && !saving.current && !document.querySelector("dialog[open]")) {
        const fresh = preview ? restoreSnapshot(next) : next;
        setSnapshot((old) => (fresh.revision > old.revision ? fresh : old));
      }
    } catch {
      setError("Couldn’t refresh this plan. Check the connection and reload.");
    }
  }, [preview]);

  useEffect(() => {
    const route = () => {
      const key = location.hash.slice(1).toLowerCase();
      setPage(pages.find((p) => p.toLowerCase() === key) || "Overview");
      setMenu(false);
      setProfile(false);
      window.scrollTo(0, 0);
    };
    const timer = window.setTimeout(() => {
      route();
      void sync();
    }, 0);
    window.addEventListener("hashchange", route);
    window.addEventListener("focus", sync);
    window.addEventListener("storage", sync);
    const poll = window.setInterval(() => {
      if (!document.hidden) void sync();
    }, 30000);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      window.removeEventListener("hashchange", route);
      window.removeEventListener("focus", sync);
      window.removeEventListener("storage", sync);
    };
  }, [sync]);

  function go(next: Page) {
    location.hash = next.toLowerCase();
    setMenu(false);
    setProfile(false);
    if (next === page) window.scrollTo(0, 0);
  }
  async function save(change: Partial<Plan>, action: string) {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const candidate = { ...plan, ...change };
      if (!planSchema.safeParse(candidate).success) {
        setError(
          "Check the fields for blanks, duplicate choices or invalid values.",
        );
        return false;
      }
      resolveTasks(candidate); // Validate references before calling the server.
      if (preview) {
        const saved = JSON.parse(localStorage.getItem(previewKey) || "null");
        if (saved?.revision > snapshot.revision) {
          setSnapshot(restoreSnapshot(saved));
          setError("Another tab made changes. Close the editor and try again.");
          return false;
        }
        const next = applyChange(snapshot, candidate, me, action);
        localStorage.setItem(previewKey, JSON.stringify(next));
        setSnapshot(next);
      } else {
        const result = await savePlan(snapshot.revision, candidate, action);
        setSnapshot(result.snapshot);
        if (result.conflict) {
          setError(
            "Another organiser saved first. Close this editor and review their changes before retrying.",
          );
          return false;
        }
      }
      return true;
    } catch (e) {
      setError(
        e instanceof DependencyError
          ? e.message
          : "Couldn’t save. Check your connection and try again.",
      );
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return (
    <Context.Provider
      value={{
        me,
        preview,
        emails,
        plan,
        budget,
        save,
        go,
        busy,
        error,
        history,
      }}
    >
      <div className="planner">
        <header className="mast">
          <div className="frame">
            <button onClick={() => go("Overview")}>
              <Brand />
            </button>
            <nav className={menu ? "open" : ""} aria-label="Planner">
              {pages.map((p) => (
                <a
                  key={p}
                  href={"#" + p.toLowerCase()}
                  aria-current={p === page ? "page" : undefined}
                  onClick={() => setMenu(false)}
                >
                  {p}
                </a>
              ))}
            </nav>
            <button
              className="account"
              aria-expanded={profile}
              aria-label="Committee profile"
              onClick={() => {
                setProfile(!profile);
                setMenu(false);
              }}
            >
              <span className="avatar">{initials(me)}</span>
              <ChevronDown size={15} />
            </button>
            <button
              className="menuToggle"
              aria-expanded={menu}
              aria-label="Navigation"
              onClick={() => {
                setMenu(!menu);
                setProfile(false);
              }}
            >
              {menu ? <X /> : <Menu />}
            </button>
            {profile && (
              <div className="profile paper stack">
                <strong>{me}</strong>
                <p>
                  {preview
                    ? "Local preview · This browser only"
                    : "Committee administrator"}
                </p>
                <button className="jump" onClick={() => go("People")}>
                  View committee
                </button>
                {!preview && (
                  <form action={adminLogoutAction}>
                    <button className="jump">
                      <LogOut size={15} />
                      Sign out
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </header>
        <main className="frame">
          {error && (
            <div className="notice split" role="alert">
              {error}
              <button aria-label="Dismiss" onClick={() => setError("")}>
                <X size={16} />
              </button>
            </div>
          )}
          <View />
        </main>
        <footer className="frame split">
          <span>
            <LockKeyhole size={13} />{" "}
            {preview
              ? "Local preview · Saved in this browser only"
              : "Private · Committee access only"}
          </span>
          <span>Ted’s Bucks &nbsp; / &nbsp; Phillip Island 2027</span>
        </footer>
      </div>
    </Context.Provider>
  );
}
