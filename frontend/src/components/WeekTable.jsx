/** The numbers behind the tin, day by day. */
import React from "react";
import { dayLabel, oneDecimal, whole } from "../utils/format";
import { MACROS } from "./WeekTin";

export default function WeekTable({ week }) {
  const last = week.days.length - 1;
  return (
    <details className="table-toggle">
      <summary>Show as a table</summary>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Meals</th>
              <th scope="col">kcal</th>
              {MACROS.map((m) => (
                <th key={m.macro} scope="col">
                  {m.label}, g
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {week.days.map((day, i) => (
              <tr key={day.date}>
                <th scope="row">{i === last ? "Today" : dayLabel(day.date)}</th>
                {day.meals ? (
                  <>
                    <td>{day.meals}</td>
                    <td>{whole(day.calories)}</td>
                    {MACROS.map((m) => (
                      <td key={m.macro}>{oneDecimal(day[m.field])}</td>
                    ))}
                  </>
                ) : (
                  <td colSpan={5} className="none">
                    nothing logged
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          {week.days_logged > 0 && (
            <tfoot>
              <tr>
                <th scope="row" colSpan={2}>
                  Average of {week.days_logged} {week.days_logged === 1 ? "day" : "days"} with meals
                </th>
                <td>{whole(week.avg_calories)}</td>
                {MACROS.map((m) => (
                  <td key={m.macro}>{oneDecimal(week[`avg_${m.field}`])}</td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </details>
  );
}
