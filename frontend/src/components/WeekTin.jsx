/**
 * The week as a masala dabba, the round steel tin with seven bowls: today in the middle, the
 * six days before it clockwise from the top left.
 *
 * In each bowl the disc's area is the day's calories until it fills the bowl, the dashed ring is
 * the goal, and the slices are the energy from carbs, protein and fat. The bowls are radio buttons, so the arrow
 * keys walk through the week and a tap picks a day.
 */
import React from "react";
import { dayLabel, whole } from "../utils/format";
import useFill from "../hooks/useFill";

/** Radii inside a bowl of 100. */
export const GOAL_RADIUS = 76;
/** At this many times the goal the disc fills the bowl, and it stops there. */
export const FULL_AT = 1.5;
export const FULL_RADIUS = GOAL_RADIUS * Math.sqrt(FULL_AT);

export const MACROS = [
  { macro: "carbs", field: "carbs_g", label: "Carbs", kcalPerGram: 4 },
  { macro: "protein", field: "protein_g", label: "Protein", kcalPerGram: 4 },
  { macro: "fat", field: "fat_g", label: "Fat", kcalPerGram: 9 },
];

export const discRadius = (calories, goal) => Math.min(FULL_RADIUS, GOAL_RADIUS * Math.sqrt(calories / goal));

export function slices(day) {
  const energy = MACROS.map(({ macro, field, kcalPerGram }) => ({ macro, value: day[field] * kcalPerGram }));
  const total = energy.reduce((sum, e) => sum + e.value, 0);
  return energy.map(({ macro, value }) => ({ macro, share: total ? value / total : 0 }));
}

const point = (r, turn) => `${r * Math.sin(turn * 2 * Math.PI)} ${-r * Math.cos(turn * 2 * Math.PI)}`;

function slicePath(r, from, to) {
  if (to - from > 0.9999) return `M0 ${-r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0 ${-r}Z`;
  return `M0 0L${point(r, from)}A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${point(r, to)}Z`;
}

function Bowl({ day, goal }) {
  const [radius, carbs, protein] = useFill([
    discRadius(day.calories, goal),
    ...slices(day).slice(0, 2).map((s) => s.share),
  ]);
  const cuts = [0, carbs, carbs + protein, 1];
  return (
    <svg viewBox="-112 -112 224 224" aria-hidden="true" focusable="false">
      <circle className="bowl-rim" r="110" fill="url(#steel-rim)" />
      <circle r="102" fill="url(#steel-wall)" />
      <circle r="96" fill="url(#steel-base)" />
      {day.meals > 0 && (
        <g data-disc={radius}>
          {MACROS.map(({ macro }, i) =>
            cuts[i + 1] - cuts[i] > 0.001 ? (
              <path key={macro} data-macro={macro} className={`fill-${macro}`} d={slicePath(radius, cuts[i], cuts[i + 1])} />
            ) : null
          )}
          <circle r={radius} fill="url(#powder)" />
          <circle className="disc-edge" r={radius} />
        </g>
      )}
      <circle className="goal-ring-under" r={GOAL_RADIUS} />
      <circle className="goal-ring" r={GOAL_RADIUS} />
    </svg>
  );
}

export default function WeekTin({ days, goal, picked, onPick }) {
  return (
    <fieldset className="tin">
      <legend className="sr-only">The last seven days. Pick one to read it.</legend>
      {days.map((day, i) => {
        const today = i === days.length - 1;
        return (
          <label key={day.date} className={`bowl bowl-${today ? "today" : i}`}>
            <input
              type="radio"
              name="day"
              value={day.date}
              checked={picked === day.date}
              onChange={() => onPick(day.date)}
            />
            <Bowl day={day} goal={goal} />
            <span className="bowl-kcal">{day.meals ? whole(day.calories) : "nothing"}</span>
            <span className="sr-only">{day.meals ? " kcal, " : " logged, "}</span>
            <span className="bowl-day">{today ? "today" : dayLabel(day.date)}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
