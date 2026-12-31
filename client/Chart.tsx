import React from "react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { fmt, type Entry } from "./components";
export default function Chart({ rows, end }: { rows: Entry[]; end?: string }) {
  const days = new Map<string, number[]>();
  const [span, setSpan] = React.useState(14);
  const start = end
    ? new Date(Date.parse(end) - (span - 1) * 86400000)
        .toISOString()
        .slice(0, 10)
    : "";
  rows
    .filter((r) => r.day >= start)
    .forEach((r) => days.set(r.day, [...(days.get(r.day) || []), r.value]));
  const data = Array.from(days, ([day, values]) => ({
    day: fmt(day),
    average: +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1),
  }));
  return (
    <section className="chart">
      <div className="row">
        <div>
          <h2>Glucose trend</h2>
          <small>
            <u />
            Daily average · mg/dl
          </small>
        </div>
        {end && (
          <div className="period">
            {[7, 14].map((n) => (
              <button
                key={n}
                aria-pressed={span === n}
                onClick={() => setSpan(n)}
              >
                {n} days
              </button>
            ))}
          </div>
        )}
      </div>
      {data.length ? (
        <ResponsiveContainer width="100%" height={208}>
          <AreaChart
            data={data}
            margin={{ top: 18, right: 20, left: -18, bottom: 0 }}
          >
            <defs>
              <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--plot)" stopOpacity=".16" />
                <stop offset="100%" stopColor="var(--plot)" stopOpacity=".01" />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="var(--line)"
              strokeDasharray="4 4"
            />
            <XAxis
              axisLine={false}
              tickLine={false}
              dataKey="day"
              minTickGap={20}
              tickMargin={9}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              domain={["auto", "auto"]}
            />
            <Tooltip
              contentStyle={{
                background: "var(--card)",
                borderRadius: 12,
                border: "1px solid var(--line)",
              }}
            />
            <Area
              isAnimationActive={false}
              type="linear"
              strokeWidth={2.5}
              dot={{ fill: "var(--card)", strokeWidth: 2, r: 3.5 }}
              dataKey="average"
              unit=" mg/dl"
              stroke="var(--plot)"
              fill="url(#shade)"
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <p className="empty">
          Your trend will appear here after your first reading.
        </p>
      )}
    </section>
  );
}
