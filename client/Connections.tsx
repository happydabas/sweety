import React, { useState } from "react";
import { api } from "./components";
export type Profile = {
  id: number;
  name: string;
  email: string;
  code?: string;
  clinic?: string;
  specialty?: string;
  registration?: string;
};
export type Link = Profile & { status: string };
export type Notice = {
  id: number;
  seen: boolean;
  message: string;
  created_at: string;
};
export function Inbox({
  notices,
  refresh,
}: {
  notices: Notice[];
  refresh: () => void;
}) {
  return (
    <div className="care">
      <div className="row">
        <h1>Notifications</h1>
        {notices.some((n) => !n.seen) && (
          <button
            onClick={async () => {
              await api("notices/read", { id: notices[0].id });
              refresh();
            }}
          >
            Mark all read
          </button>
        )}
      </div>
      <section>
        {!notices.length
          ? "Connection updates will appear here."
          : notices.map((n) => (
              <div className="notice" key={n.id}>
                {!n.seen && <b>New · </b>}
                {n.message}
                <small>{new Date(n.created_at).toLocaleString()}</small>
              </div>
            ))}
      </section>
    </div>
  );
}
export function Connections({
  doctor,
  user,
  links,
  refresh,
  view,
}: {
  doctor: boolean;
  user: Profile;
  links: Link[];
  refresh: () => void;
  view: (id: number) => void;
}) {
  const [code, set] = useState(""),
    [found, show] = useState<Profile>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [remove, confirm] = useState<number>(),
    [message, note] = useState("");
  async function run(action: string, id?: number) {
    wait(true);
    warn("");
    note("");
    try {
      if (action === "find") {
        show(undefined);
        show(await api("find-doctor", { code }));
        return;
      }
      await api("connections", { action, id, code: found?.code });
      note(
        (
          {
            request: "Request sent. No readings are shared until acceptance.",
            accept: "Request accepted.",
            reject: "Request declined.",
            cancel: "Request cancelled.",
            disconnect: "Access removed.",
          } as Record<string, string>
        )[action],
      );
      confirm(undefined);
      show(undefined);
      set("");
    } catch (e: any) {
      warn(e.message);
    } finally {
      wait(false);
      refresh();
    }
  }
  const pending = links.filter((l) => l.status === "pending"),
    active = links.filter((l) => l.status === "connected");
  return (
    <div className="care">
      <div className="row">
        <h1>{doctor ? "My patients" : "My doctors"}</h1>
        <button onClick={refresh}>Refresh</button>
      </div>
      {doctor ? (
        <section>
          <small>Your doctor ID</small>
          <h2>{user.code}</h2>
          <p>
            {user.specialty} · {user.clinic}
          </p>
          Share this ID with a patient to receive a request.
        </section>
      ) : (
        <section>
          <h2>Find a doctor</h2>
          <p>
            Enter the ID your doctor shared with you. For the local demo, try
            DOC-10482. Use fictional data only.
          </p>
          <form
            className="lookup"
            onSubmit={(e) => {
              e.preventDefault();
              run("find");
            }}
          >
            <input
              aria-label="Doctor ID"
              placeholder="DOC-10482"
              required
              value={code}
              onChange={(e) => {
                set(e.target.value);
                show(undefined);
              }}
            />
            <button className="primary" disabled={busy}>
              Find doctor
            </button>
          </form>
          {found && (
            <div className="notice">
              <h2>{found.name}</h2>
              <p>
                {found.specialty} · {found.clinic} · {found.code}
              </p>
              <p>
                Sending a request shares your name. If accepted, this doctor can
                view and export all past and future readings and reports until
                you disconnect.
              </p>
              <button
                className="primary"
                disabled={busy || links.some((l) => l.code === found.code)}
                onClick={() => run("request")}
              >
                {links.some((l) => l.code === found.code)
                  ? "Already listed"
                  : "Send request"}
              </button>
            </div>
          )}
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      {message && <strong aria-live="polite">{message}</strong>}
      <section>
        <h2>
          {doctor ? "Connection requests" : "Pending requests"} (
          {pending.length})
        </h2>
        {!pending.length && <p>No pending requests.</p>}
        {pending.map((p) => (
          <div className="row notice" key={p.id}>
            <div>
              {p.name}
              <small>{p.clinic}</small>
            </div>
            {doctor ? (
              <div className="actions">
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => run("accept", p.id)}
                >
                  Accept
                </button>
                <button
                  className="outline"
                  disabled={busy}
                  onClick={() => run("reject", p.id)}
                >
                  Reject
                </button>
              </div>
            ) : (
              <button disabled={busy} onClick={() => run("cancel", p.id)}>
                Cancel request
              </button>
            )}
          </div>
        ))}
      </section>
      <section>
        <h2>
          {doctor ? "Connected patients" : "Connected doctors"} ({active.length}
          )
        </h2>
        {!active.length && <p>No active connections.</p>}
        {active.map((p) => (
          <div key={p.id} className="row notice">
            <div>
              {p.name}
              <small>
                {doctor ? "Read only" : p.specialty + " · " + p.clinic}
              </small>
            </div>
            {doctor ? (
              <button className="outline" onClick={() => view(p.id)}>
                View journal
              </button>
            ) : remove === p.id ? (
              <div className="actions">
                <button onClick={() => confirm(undefined)}>Keep sharing</button>
                <button
                  disabled={busy}
                  className="primary"
                  onClick={() => run("disconnect", p.id)}
                >
                  Stop sharing
                </button>
              </div>
            ) : (
              <button className="outline" onClick={() => confirm(p.id)}>
                Disconnect
              </button>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
