/**
 * The week screen, shared by the sample and the live app: the picked day in words, the tin,
 * whatever adds a meal (`children`), and the table.
 */
import React, { useEffect, useState } from "react";
import { dayLabel, whole } from "../utils/format";
import Materials from "./Materials";
import WeekTable from "./WeekTable";
import WeekTin, { FULL_AT, MACROS } from "./WeekTin";

export default function WeekView({ week, goal, mealNames, headingRef, children }) {
  const today = week.days[week.days.length - 1];
  const [picked, setPicked] = useState(today.date);

  // A new meal always lands in today's bowl, so that is the one to look at.
  useEffect(() => setPicked(today.date), [today.date, today.meals]);

  const day = week.days.find((d) => d.date === picked) ?? today;
  const name = day === today ? "Today" : dayLabel(day.date);
  const names = mealNames?.(day.date) ?? [];

  return (
    <div className="week">
      <Materials />
      <div className="day">
        <h1 ref={headingRef} tabIndex={-1}>
          {name}: {day.meals ? `${whole(day.calories)} of ${whole(goal)} kcal` : "nothing logged"}
        </h1>
        <ul className="macros">
          {MACROS.map(({ macro, field, label }) => (
            <li key={macro}>
              <i className={`dot fill-${macro}`} aria-hidden="true" />
              {label} {day.meals ? `${whole(day[field])} g` : ""}
            </li>
          ))}
        </ul>
        <p className="day-meals">
          {day.meals > 0 && `${day.meals} ${day.meals === 1 ? "meal" : "meals"}`}
          {names.length > 0 && `: ${names.join("; ")}`}
        </p>
      </div>

      <div className="tin-side">
        <WeekTin days={week.days} goal={goal} picked={day.date} onPick={setPicked} />
        <p className="tin-key">
          One bowl per day. The bigger the disc, the more calories, up to {whole(goal * FULL_AT)} kcal. The dashed ring
          is {whole(goal)} kcal; the colours show energy from carbs, protein and fat.
        </p>
      </div>

      <div className="add">{children}</div>

      <WeekTable week={week} />
    </div>
  );
}
