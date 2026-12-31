import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { fmt } from "./components";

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

export function Hills() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 620 226"
      preserveAspectRatio="xMaxYMax slice"
      className="hills"
    >
      <defs>
        <filter id="paper">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".63"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <path id="tree" d="M0 0 Q-10 -2 -4 -35 L0 -51 Q7 -30 6 -12 Q7 1 0 0Z" />
      </defs>
      <circle cx="464" cy="87" r="40" fill="#ffa365" />
      <path
        fill="#fff8e6"
        d="M310 76q10 -6 32 -7q16 -21 34 -6q23 -8 37 9zM510 47q8 -5 19 -5q13 -14 24 -3q19 -2 23 6z"
      />
      <path
        d="M100 226 Q258 148 304 146T386 127Q418 116 446 128T518 118Q560 93 620 90V226H210Z"
        fill="#b3c6da"
      />
      <path
        d="M65 226Q236 149 333 159T509 139L620 116V226H162Z"
        fill="#7ea7ad"
      />
      <path d="M160 226 Q248 169 366 175T620 126V226" fill="#d6d886" />
      <path d="M265 226Q330 204 414 185T620 142V226Z" fill="#91ad76" />
      <g transform="translate(467 145) rotate(-6)">
        <path fill="#fff3d7" d="M0 0V-20L13 -30L26 -19V0Z" />
        <path fill="#e7cec0" d="M26 0V-20H49V0Z" />
        <path fill="#c75437" d="M-3 -19L13 -33H38L52 -19H24L13 -29L0 -19Z" />
        <path
          fill="#303d4a"
          d="M8 0V-12H15V0M31 -13H36V-7H31M41 -13H45V-7H41"
        />
      </g>
      <g fill="#305856">
        <use href="#tree" transform="translate(449 151) scale(.68 .91)" />
        <use href="#tree" transform="translate(457 149) scale(.61 .67)" />
        <use href="#tree" transform="translate(531 142) scale(.77 1.24)" />
      </g>
      <path fill="#5b9167" d="M361 226Q419 120 620 133V226Z" />
      <path
        fill="#f3dfac"
        d="M474 145C571 157 375 176 400 226H443C416 184 581 153 474 145Z"
      />
      <path fill="#326457" d="M453 226Q543 162 620 160V226Z" />
      <path fill="#193f42" d="M513 226Q574 189 620 195V226Z" />
      <g fill="#214747">
        <use href="#tree" transform="translate(581 188) scale(1.45 2.08)" />
        <use href="#tree" transform="translate(598 190) scale(1.15 1.45)" />
      </g>
      <path
        d="M378 40q7 -1 10 5q2 -7 10 -8M409 52q6 0 8 4q2 -5 8 -6M400 28q4 0 6 3q2 -4 6 -4"
        stroke="#32444b"
        fill="none"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <rect
        width="100%"
        height="100%"
        filter="url(#paper)"
        opacity=".25"
        style={{ mixBlendMode: "multiply" }}
      />
    </svg>
  );
}
