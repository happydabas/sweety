import React, { useState } from "react";
import {
  Eye,
  EyeOff,
  X,
  Check,
  Sunrise,
  Coffee,
  Sun,
  Moon,
  ArrowDown,
  ArrowUp,
  Activity,
  ClipboardList,
} from "lucide-react";
import { slots, reading } from "../shared/rules";
export type Entry = { day: string; slot: number; value: number; id: number };
export type Report = {
  start: string;
  end: string;
  high: number | null;
  low: number | null;
  avg: number | null;
  count: number;
  rows: Entry[];
};
export const icons = [Sunrise, Coffee, Sun, Moon];
export const fmt = (d: string, year = false) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: year ? "numeric" : undefined,
  });
export async function api(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
) {
  const res = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.status === 401 && !["login", "register", "me"].includes(path))
    location.reload();
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(data.error || "Unable to complete request.");
  return data;
}
export function Brand() {
  return <strong className="brand">Sweety</strong>;
}
import { Review } from "./Connections";
export function Login({ done }: { done: () => void }) {
  const [review, reviewMode] = useState(false),
    [role, choose] = useState("patient");
  const [register, set] = useState(false),
    [show, toggle] = useState(false),
    [err, error] = useState(""),
    [busy, wait] = useState(false);
  async function submit(data: object, signup = register) {
    wait(true);
    error("");
    try {
      await api(signup ? "register" : "login", data);
      done();
    } catch (e: any) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  if (review) return <Review back={() => reviewMode(false)} />;
  return (
    <main className="auth">
      <section>
        <Brand />
        <h1>{register ? "Create your account" : "Welcome back"}</h1>
        <p>
          {register
            ? "Choose your role. Use fictional details for this demo."
            : "Sign in to your glucose journal."}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(Object.fromEntries(new FormData(e.currentTarget)));
          }}
        >
          {register && (
            <label>
              Account type
              <select
                name="role"
                value={role}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="patient">Patient</option>
                <option value="doctor">Doctor</option>
              </select>
            </label>
          )}
          {register && role === "doctor" && (
            <>
              <label>
                Medical registration number
                <input required name="registration" maxLength={120} />
              </label>
              <label>
                Specialization
                <input required name="specialty" maxLength={120} />
              </label>
              <label>
                Hospital or clinic
                <input required name="clinic" maxLength={120} />
              </label>
              <small>Doctor access requires manual approval.</small>
            </>
          )}
          {register && (
            <label>
              Name
              <input name="name" required maxLength={80} />
            </label>
          )}
          <label>
            Email
            <input
              name="email"
              type="email"
              required
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <div className="password">
              <input
                type={show ? "text" : "password"}
                name="password"
                required
                minLength={8}
                placeholder="At least 8 characters"
              />
              <button
                type="button"
                aria-label="Show or hide password"
                onClick={() => toggle(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {err && <p role="alert">{err}</p>}
          <button className="primary" disabled={busy}>
            {register ? "Create account" : "Sign in"}
          </button>
        </form>
        <button
          className="switch"
          onClick={() => {
            set(!register);
            error("");
          }}
        >
          {register
            ? "Already registered? Sign in"
            : "New to Sweety? Create account"}
        </button>
        <div className="demo">Explore with sample data</div>
        <div className="row">
          {["patient", "doctor"].map((role) => (
            <button
              className="outline"
              disabled={busy}
              key={role}
              onClick={() =>
                submit(
                  { email: role + "@sweety.test", password: "SweetyDemo42" },
                  false,
                )
              }
            >
              {role === "patient" ? "Patient" : "Doctor"} demo
            </button>
          ))}
        </div>
        <button className="review" onClick={() => reviewMode(true)}>
          Doctor application review
        </button>
      </section>
    </main>
  );
}
export function Stats({ r }: { r: Report }) {
  return (
    <div className="stats">
      {["Average", "Lowest", "Highest", "Readings"].map((name, i) => {
        const Icon = [Activity, ArrowDown, ArrowUp, ClipboardList][i];
        return (
          <div key={name}>
            <small>
              <Icon />
              {name}
            </small>
            <b>{[r.avg?.toFixed(1), r.low, r.high, r.count][i] ?? "—"}</b>
            {i < 3 && <em>mg/dl</em>}
          </div>
        );
      })}
    </div>
  );
}
export function Form({
  entry,
  today,
  onSave,
  close,
}: {
  entry: Partial<Entry>;
  today: string;
  onSave: (data: Omit<Entry, "id">) => Promise<void>;
  close: () => void;
}) {
  const [slot, select] = useState(entry.slot ?? 0),
    [err, error] = useState(""),
    [busy, wait] = useState(false);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const result = reading(today).safeParse({
      value: data.get("value") ? Number(data.get("value")) : undefined,
      day: data.get("day"),
      slot,
    });
    if (!result.success) return error(result.error.issues[0].message);
    wait(true);
    try {
      await onSave(result.data);
    } catch (e: any) {
      error(e.message);
      wait(false);
    }
  }
  return (
    <form onSubmit={save} noValidate>
      <div className="row">
        <h2>{entry.id ? "Edit" : "Add"} reading</h2>
        <button aria-label="Close" type="button" onClick={close}>
          <X />
        </button>
      </div>
      <label>
        Date
        <input
          type="date"
          name="day"
          max={today}
          defaultValue={entry.day || today}
        />
      </label>
      <label>
        Time slot
        <select value={slot} onChange={(e) => select(+e.target.value)}>
          {slots.map((s, i) => (
            <option key={s} value={i}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <label>
        Glucose (mg/dl)
        <input
          autoFocus
          type="number"
          name="value"
          placeholder="40 – 600"
          defaultValue={entry.value}
        />
      </label>
      {err && <p role="alert">{err}</p>}
      <button className="primary" disabled={busy}>
        <Check />
        Save reading
      </button>
    </form>
  );
}
