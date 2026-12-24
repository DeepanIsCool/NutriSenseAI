/** What was read from one meal: its name, energy, macros and allergens. */
import React from "react";
import { listInWords, whole } from "../utils/format";
import { MACROS } from "./WeekTin";

export default function Reading({ reading, note, children }) {
  return (
    <section className="reading" aria-labelledby="reading-name">
      <h2 id="reading-name">{reading.food_name}</h2>
      {note && <p className="reading-note">{note}</p>}
      <dl className="numbers">
        <div>
          <dt>Energy</dt>
          <dd>{whole(reading.calories)} kcal</dd>
        </div>
        {MACROS.map(({ macro, field, label }) => (
          <div key={macro}>
            <dt>
              <i className={`dot fill-${macro}`} aria-hidden="true" />
              {label}
            </dt>
            <dd>{whole(reading[field])} g</dd>
          </div>
        ))}
      </dl>
      {reading.allergens.length > 0 && <p>Contains {listInWords(reading.allergens)}</p>}
      {typeof reading.confidence === "number" && (
        <p>The model puts its own confidence at {Math.round(reading.confidence * 100)}%. Check the numbers before you rely on them.</p>
      )}
      {children}
    </section>
  );
}
