import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { fmt, type Entry } from "./components";

export function DayPicker({
  day,
  today,
  select,
}: {
  day: string;
  today: string;
  select: (day: string) => void;
}) {
  const shift = (n: number) =>
    new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
  const weekday = new Date(day + "T12:00:00").toLocaleDateString("en-GB", {
    weekday: "long",
  });
  return (
    <div className="dayPicker">
      <button aria-label="Previous day" onClick={() => select(shift(-1))}>
        <ChevronLeft />
      </button>
      <label>
        {day === today ? "Today" : weekday}, {fmt(day, true)}
        <input
          aria-label="Journal date"
          type="date"
          max={today}
          value={day}
          onChange={(e) => {
            if (e.target.value && e.target.value <= today)
              select(e.target.value);
          }}
        />
      </label>
      <button
        aria-label="Next day"
        disabled={day === today}
        onClick={() => select(shift(1))}
      >
        <ChevronRight />
      </button>
      {day !== today && <button onClick={() => select(today)}>Today</button>}
    </div>
  );
}

export function SlotWeek({
  day,
  slot,
  rows,
}: {
  day: string;
  slot: number;
  rows: Entry[];
}) {
  const values = new Map(
    rows.filter((row) => row.slot === slot).map((r) => [r.day, r.value]),
  );
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.parse(day) - (6 - i) * 86400000);
    const date = d.toISOString().slice(0, 10);
    return {
      date,
      value: values.get(date),
      label: d.toLocaleDateString("en-GB", {
        weekday: "short",
        timeZone: "UTC",
      }),
    };
  });
  const top = Math.max(...week.map((d) => d.value ?? 0));
  return (
    <div className="slotWeek">
      <small>Same time slot · 7 days</small>
      <div className="bars">
        {week.map(({ date, value, label }) => (
          <div
            className="barColumn"
            key={date}
            title={
              fmt(date, true) +
              " · " +
              (value ? value + " mg/dl" : "No reading")
            }
          >
            <div className="barSpace">
              <div
                className="bar"
                style={{ height: value ? (value / top) * 100 + "%" : "0%" }}
              >
                <span>{value ?? "–"}</span>
              </div>
            </div>
            <span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
