import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { ArrowRight, Plus, X } from "lucide-react";
import {
  committee,
  type Person,
  type Plan,
  type Snapshot,
  forecast,
} from "@/lib/planner/model";

export const pages = [
  "Overview",
  "Tasks",
  "Weekend",
  "People",
  "Houses",
  "Decisions",
  "Budget",
] as const;
export type Page = (typeof pages)[number];
export type App = {
  me: Person;
  preview: boolean;
  emails: string[];
  plan: Plan;
  history: Snapshot["history"];
  budget: ReturnType<typeof forecast>;
  save: (change: Partial<Plan>, label: string) => Promise<boolean>;
  go: (page: Page) => void;
  busy: boolean;
  error: string;
};
export const Context = createContext<App | null>(null);
export const useApp = () => useContext(Context)!;
export function initials(name: string) {
  return name === "Harry"
    ? "HW"
    : name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .slice(0, 2);
}
export function put<T extends { id: string }>(rows: T[], row: T) {
  return rows.some((r) => r.id === row.id)
    ? rows.map((r) => (r.id === row.id ? row : r))
    : [...rows, { ...row, id: crypto.randomUUID() }];
}
export function Heading({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children?: ReactNode;
}) {
  return (
    <header className="pageTitle split">
      <div>
        <span className="kicker">Phillip Island · 2–4 April 2027</span>
        <h1>{title}</h1>
        <p>{intro}</p>
      </div>
      {children}
    </header>
  );
}
export function Add({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="primary" onClick={onClick}>
      <Plus size={17} />
      {children}
    </button>
  );
}
export function Jump({ to, children }: { to: Page; children: ReactNode }) {
  const { go } = useApp();
  return (
    <button className="jump" onClick={() => go(to)}>
      {children}
      <ArrowRight size={16} />
    </button>
  );
}
export function TextField({
  label,
  value,
  onChange,
  required = false,
  type = "text",
  max = 160,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  required?: boolean;
  type?: string;
  max?: number;
}) {
  return (
    <label>
      {label}
      <input
        type={type}
        value={value}
        required={required}
        maxLength={max}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function NumberField({
  label,
  value,
  onChange,
  money = false,
  optional = false,
  min = 0,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  money?: boolean;
  optional?: boolean;
  min?: number;
}) {
  const scale = money ? 100 : 1;
  return (
    <label>
      {label}
      <input
        type="number"
        required={!optional}
        min={min}
        max={money ? 1000000 : 200}
        step={1 / scale}
        defaultValue={optional && !value ? "" : value / scale}
        onChange={(e) => onChange(Math.round(Number(e.target.value) * scale))}
      />
    </label>
  );
}
export function Notes({
  value,
  onChange,
  label = "Notes",
}: {
  value: string;
  onChange: (s: string) => void;
  label?: string;
}) {
  return (
    <label>
      {label}
      <textarea
        rows={3}
        maxLength={2000}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (s: T) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option value={o} key={o}>
            {o || "Unassigned"}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Owner({
  value,
  onChange,
}: {
  value: Person | "";
  onChange: (s: Person | "") => void;
}) {
  return (
    <Choice
      label="Assigned to"
      value={value}
      options={["", ...committee] as const}
      onChange={onChange}
    />
  );
}
export function Tick({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (s: boolean) => void;
}) {
  return (
    <label className="tick">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}
export function Editor({
  title,
  children,
  close,
  submit,
  remove,
  button = "Save changes",
  pending = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  submit: () => Promise<boolean>;
  remove?: () => Promise<boolean>;
  button?: string;
  pending?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { busy, error } = useApp();
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      aria-label={title}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!pending && (await submit())) close();
        }}
      >
        <div className="split">
          <h2>{title}</h2>
          <button
            type="button"
            disabled={busy}
            onClick={close}
            aria-label="Close"
          >
            <X />
          </button>
        </div>
        {children}
        {error && <p role="alert">{error}</p>}
        <div className="split">
          {remove ? (
            <button
              type="button"
              className="danger"
              disabled={busy || pending}
              onClick={async () => {
                if (
                  confirm("Remove this item from the plan?") &&
                  (await remove())
                )
                  close();
              }}
            >
              Remove
            </button>
          ) : (
            <span />
          )}
          <button className="primary" disabled={busy || pending}>
            {busy ? "Saving…" : button}
          </button>
        </div>
      </form>
    </dialog>
  );
}
