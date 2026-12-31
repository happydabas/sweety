import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  X,
  Bell,
  Users,
  LayoutGrid,
  History,
  ChartNoAxesCombined,
  Plus,
  Moon,
  Sun,
  LogOut,
  Pencil,
  Trash2,
  Download,
  ChevronLeft,
  ChevronRight,
  Check,
} from "lucide-react";
import { slots } from "../shared/rules";
import {
  Login,
  Brand,
  Stats,
  Form,
  api,
  fmt,
  icons,
  type Entry,
  type Report,
} from "./components";
const Chart = React.lazy(() => import("./Chart"));
import "@fontsource-variable/manrope";
import "@fontsource-variable/source-serif-4";
import { DayPicker, SlotWeek } from "./Journal";
import "./style.css";
import {
  Connections,
  Inbox,
  type Link,
  type Notice,
  type Profile,
} from "./Connections";
type Person = Profile;
type User = Person & { role: string; today: string };
function App() {
  const [user, set] = useState<User | null>(),
    [dark, theme] = useState(localStorage.theme === "dark");
  const load = () =>
    api("me")
      .then(set)
      .catch(() => set(null));
  useEffect(() => {
    load();
  }, []);
  return (
    <div className={dark ? "app dark" : "app"}>
      {user === undefined ? (
        <p>Loading…</p>
      ) : user ? (
        <Home
          user={user}
          logout={() => set(null)}
          toggle={() => {
            localStorage.theme = dark ? "light" : "dark";
            theme(!dark);
          }}
          dark={dark}
        />
      ) : (
        <Login done={load} />
      )}
    </div>
  );
}
function Home({
  user,
  logout,
  dark,
  toggle,
}: {
  user: User;
  logout: () => void;
  dark: boolean;
  toggle: () => void;
}) {
  const doctor = user.role === "doctor";
  const [patients, list] = useState<Person[]>([]),
    [pid, pick] = useState(0);
  const [tab, go] = useState(0),
    [date, setDate] = useState(user.today),
    [period, setPeriod] = useState("daily");
  const [page, setPage] = useState(1),
    [from, start] = useState(""),
    [to, end] = useState(""),
    [slot, filter] = useState("");
  const [report, show] = useState<Report>(),
    [trend, graph] = useState<Entry[]>([]),
    [rows, fill] = useState<Entry[]>([]),
    [total, count] = useState(0);
  const [entry, edit] = useState<Partial<Entry>>(),
    [remove, confirm] = useState<Entry>(),
    [profile, menu] = useState(false);
  const [event, refresh] = useState(0),
    [loading, wait] = useState(true),
    [error, warn] = useState(""),
    [toast, notify] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const person = doctor ? patients.find((p) => p.id === pid) : user;
  const params = new URLSearchParams();
  if (doctor) params.set("patient", String(pid));
  const history = new URLSearchParams(params);
  if (from) history.set("from", from);
  if (to) history.set("to", to);
  if (slot) history.set("slot", slot);
  const range = tab === 0 ? "daily" : period;
  const [journal, selectDay] = useState(user.today);
  const day = tab === 0 ? journal : tab === 1 ? user.today : date;
  const close = () => {
    edit(undefined);
    confirm(undefined);
    menu(false);
    modal.current?.close();
  };
  useEffect(() => {
    if (entry || remove || profile) modal.current?.showModal();
  }, [entry, remove, profile]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => notify(""), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  const [links, updateLinks] = useState<Link[]>([]),
    [notices, updateNotices] = useState<Notice[]>([]),
    [sync, reload] = useState(0),
    [syncError, fail] = useState("");
  const syncNow = () => reload((n) => n + 1);
  useEffect(() => {
    let current = true;
    const load = async () => {
      try {
        const result = await api("connections");
        if (!current) return;
        fail("");
        updateLinks(result.links);
        updateNotices(result.notices);
        if (doctor) {
          const connected = result.links
            .filter((p: Link) => p.status === "connected")
            .sort((a: Link, b: Link) => a.name.localeCompare(b.name));
          list(connected);
          if (!connected.some((p: Link) => p.id === pid)) {
            wait(!!connected.length);
            show(undefined);
            fill([]);
            graph([]);
            pick(connected[0]?.id || 0);
          }
        }
      } catch (e: any) {
        if (current) fail(e.message);
      }
    };
    load();
    const timer = setInterval(load, 5000);
    window.addEventListener("focus", load);
    return () => {
      current = false;
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [sync, pid]);
  useEffect(() => {
    if (tab >= 3 || (doctor && !pid)) return;
    let active = true;
    wait(true);
    warn("");
    const load = async () => {
      if (tab === 1) {
        const h = await api(
          "readings?" + history + "&page=" + page + "&limit=10",
        );
        if (active) {
          fill(h.rows);
          count(h.total);
          if (!h.rows.length && page > 1)
            setPage(Math.max(1, Math.ceil(h.total / 10)));
        }
      } else {
        const [r, t] = await Promise.all([
          api("reports?" + params + "&date=" + day + "&period=" + range),
          tab === 0
            ? api("reports?" + params + "&date=" + day + "&period=trend")
            : null,
        ]);
        if (active) {
          show(r);
          graph(t?.rows || r.rows);
        }
      }
    };
    load()
      .catch((e) => active && warn(e.message))
      .finally(() => active && wait(false));
    return () => {
      active = false;
    };
  }, [tab, page, from, to, slot, pid, day, range, event]);
  function saved(text: string) {
    close();
    notify(text);
    refresh(event + 1);
  }
  const available = slots.findIndex(
    (_, i) => !report?.rows.some((r) => r.slot === i),
  );
  const latest = report?.rows.at(-1);
  const table = (items: Entry[]) => (
    <section className={tab === 1 ? "table history-list" : "table"}>
      {items.length ? (
        <>
          {tab === 1 && (
            <div className="record-head">
              <span>Date</span>
              <span>Time slot</span>
              <span>Glucose</span>
              {!doctor && <span>Actions</span>}
            </div>
          )}
          {items.map((r) => (
            <div className="record" key={r.id}>
              <span>{fmt(r.day, true)}</span>
              <span>{slots[r.slot]}</span>
              <strong>
                {r.value} <em>mg/dl</em>
              </strong>
              {!doctor && (
                <div>
                  <button aria-label="Edit reading" onClick={() => edit(r)}>
                    <Pencil />
                  </button>
                  <button
                    aria-label="Delete reading"
                    onClick={() => confirm(r)}
                  >
                    <Trash2 />
                  </button>
                </div>
              )}
            </div>
          ))}
        </>
      ) : (
        <div className="empty">
          No readings for these dates. Try another date or range.
        </div>
      )}
    </section>
  );
  return (
    <>
      <header>
        <div className="wrap">
          <Brand />
          <nav>
            {[
              "Overview",
              "History",
              "Reports",
              doctor ? "My patients" : "My doctors",
            ].map((n, i) => {
              const Icon = [LayoutGrid, History, ChartNoAxesCombined, Users][i];
              return (
                <button
                  className={tab === i ? "active" : ""}
                  key={n}
                  onClick={() => {
                    go(i);
                    syncNow();
                  }}
                >
                  <Icon />
                  {n}
                </button>
              );
            })}
          </nav>
          <div className="tools">
            <button
              className="bell"
              aria-label="Notifications"
              onClick={() => {
                go(4);
                syncNow();
              }}
            >
              <Bell />
              {notices.some((n) => !n.seen) && <i />}
            </button>
            <button aria-label="Switch theme" onClick={toggle}>
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              className="avatar"
              aria-label="Account"
              onClick={() => menu(true)}
            >
              {user.name
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {syncError && <p role="alert">{syncError}</p>}
        {tab === 3 ? (
          <Connections
            doctor={doctor}
            user={user}
            links={links}
            refresh={syncNow}
            view={(id) => {
              wait(true);
              pick(id);
              go(0);
            }}
          />
        ) : tab === 4 ? (
          <Inbox notices={notices} refresh={syncNow} />
        ) : (
          <>
            {doctor && patients.length > 0 && (
              <section className="doctor row">
                <b>Doctor view · Read only</b>
                <select
                  aria-label="Assigned patient"
                  value={pid}
                  onChange={(e) => {
                    wait(true);
                    pick(+e.target.value);
                    setPage(1);
                  }}
                >
                  {patients.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </section>
            )}
            <div className="row heading">
              <div>
                <h1>
                  {tab === 0
                    ? doctor
                      ? person?.name || "Patients"
                      : "Glucose journal"
                    : tab === 1
                      ? "Reading history"
                      : "Glucose reports"}
                </h1>
                {tab === 0 && (
                  <DayPicker
                    day={journal}
                    today={user.today}
                    select={selectDay}
                  />
                )}
              </div>
              {!doctor && (
                <button
                  className="primary"
                  onClick={() =>
                    edit({
                      day,
                      slot: tab === 0 && available >= 0 ? available : 0,
                    })
                  }
                >
                  <Plus />
                  Add reading
                </button>
              )}
            </div>
            {tab === 2 && (
              <div className="row filters">
                <div className="tabs">
                  {["daily", "mtd", "monthly"].map((p, i) => (
                    <button
                      key={p}
                      className={period === p ? "active" : ""}
                      onClick={() => setPeriod(p)}
                    >
                      {["Daily", "Month to date", "Previous month"][i]}
                    </button>
                  ))}
                </div>
                <input
                  aria-label="Report date"
                  type="date"
                  max={user.today}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
            )}
            {tab === 1 && (
              <div className="filters history-filters">
                <label>
                  From
                  <input
                    type="date"
                    value={from}
                    max={user.today}
                    onChange={(e) => {
                      start(e.target.value);
                      setPage(1);
                    }}
                  />
                </label>
                <label>
                  To
                  <input
                    type="date"
                    value={to}
                    max={user.today}
                    onChange={(e) => {
                      end(e.target.value);
                      setPage(1);
                    }}
                  />
                </label>
                <label>
                  Time slot
                  <select
                    value={slot}
                    onChange={(e) => {
                      filter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">All slots</option>
                    {slots.map((s, i) => (
                      <option value={i} key={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  onClick={() => {
                    start("");
                    end("");
                    filter("");
                    setPage(1);
                  }}
                >
                  Clear
                </button>
                <a
                  className="outline"
                  download="sweety.csv"
                  href={"/api/export?" + history}
                >
                  <Download />
                  CSV
                </a>
              </div>
            )}
            {error ? (
              <p role="alert">{error}</p>
            ) : loading ? (
              <section className="loading">Loading readings…</section>
            ) : !person ? (
              <section className="doctor-intro">
                <small>Your doctor ID</small>
                <h2>{user.code}</h2>
                <p>
                  Share this ID with a patient. Their request will appear under
                  My patients.
                </p>
                <button className="outline" onClick={() => go(3)}>
                  View doctor ID and requests
                </button>
              </section>
            ) : tab === 1 ? (
              <>
                {table(rows)}
                <div className="row pages">
                  <small>{total} {total === 1 ? "reading" : "readings"}</small>
                  <div className="tools">
                    <button
                      disabled={page === 1}
                      onClick={() => setPage(page - 1)}
                    >
                      <ChevronLeft />
                    </button>
                    {page} / {Math.max(1, Math.ceil(total / 10))}
                    <button
                      disabled={page * 10 >= total}
                      onClick={() => setPage(page + 1)}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                </div>
              </>
            ) : report && tab === 2 ? (
              <>
                <h3>
                  {fmt(report.start, true)}
                  {period !== "daily" ? " – " + fmt(report.end, true) : ""}
                </h3>
                <Stats r={report} />
                {period !== "daily" && <Chart rows={trend} />}
                {table(report.rows)}
              </>
            ) : (
              report && (
                <>
                  <div className="grid">
                    <section className="summary">
                      <div className="readingSummary">
                        <div className="latest">
                          <small>Latest reading</small>
                          <strong>
                            {latest?.value ?? "—"} <em>mg/dl</em>
                          </strong>
                          <div>
                            {latest ? slots[latest.slot] : "No entries yet"}
                          </div>
                        </div>
                        {latest && (
                          <SlotWeek
                            day={journal}
                            slot={latest.slot}
                            rows={trend}
                          />
                        )}
                      </div>
                      <div className="numbers">
                        {["Average", "Lowest", "Highest"].map((label, i) => (
                          <div key={label}>
                            <small>{label}</small>
                            <b>
                              {[
                                report.avg?.toFixed(1),
                                report.low,
                                report.high,
                              ][i] ?? "—"}
                            </b>{" "}
                            <em>mg/dl</em>
                          </div>
                        ))}
                      </div>
                    </section>
                    <section className="slots">
                      <div className="row">
                        <h2>
                          {journal === user.today
                            ? "Today’s readings"
                            : fmt(journal)}
                        </h2>
                        <small>{report.count} of 4</small>
                      </div>
                      {slots.map((s, i) => {
                        const r = report.rows.find((a) => a.slot === i),
                          Icon = icons[i];
                        return (
                          <button
                            disabled={doctor}
                            className="slot"
                            key={s}
                            onClick={() => edit(r || { slot: i, day: journal })}
                          >
                            <i>
                              <Icon />
                            </i>
                            <span className="slot-name">{s}</span>
                            {r ? (
                              <strong>
                                {r.value} <em>mg/dl</em>
                              </strong>
                            ) : doctor ? (
                              <span className="slot-missing">—</span>
                            ) : (
                              <span className="slot-add">
                                <Plus />
                                Add
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </section>
                  </div>
                  <Chart key={journal} rows={trend} end={journal} />
                </>
              )
            )}
          </>
        )}
      </main>
      <dialog ref={modal} onCancel={close}>
        {entry ? (
          <Form
            entry={entry}
            today={user.today}
            close={close}
            onSave={async (data) => {
              await api(
                entry.id ? "readings/" + entry.id : "readings",
                data,
                entry.id ? "PUT" : "POST",
              );
              saved(entry.id ? "Reading updated" : "Reading saved");
            }}
          />
        ) : remove ? (
          <>
            <h2>Delete reading?</h2>
            <p>
              {fmt(remove.day, true)} · {slots[remove.slot]} · {remove.value}{" "}
              mg/dl
            </p>
            <div className="row">
              <button onClick={close}>Cancel</button>
              <button
                className="primary danger"
                onClick={async () => {
                  try {
                    await api("readings/" + remove.id, {}, "DELETE");
                    saved("Reading deleted");
                  } catch (e: any) {
                    close();
                    warn(e.message);
                  }
                }}
              >
                Delete
              </button>
            </div>
          </>
        ) : (
          profile && (
            <>
              <div className="row">
                <h2>{user.name}</h2>
                <button aria-label="Close" onClick={close}>
                  <X />
                </button>
              </div>
              <p>
                {user.email} · {user.role}
                {doctor && (
                  <>
                    <br />
                    {user.specialty} · {user.clinic}
                    <br />
                    Doctor ID {user.code}
                  </>
                )}
              </p>
              <button
                className="outline"
                onClick={async () => {
                  await api("logout", {});
                  logout();
                }}
              >
                <LogOut />
                Sign out
              </button>
            </>
          )
        )}
      </dialog>
      {toast && (
        <div role="status">
          <Check />
          {toast}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.Suspense fallback={<div>Loading…</div>}>
    <App />
  </React.Suspense>,
);
