/** The planner: a short form, then seven days of meals from Gemini. */
import React, { useState } from "react";
import useCall from "../hooks/useCall";
import { generateMealPlan } from "../utils/api";
import { whole } from "../utils/format";
import ErrorLine from "./ErrorLine";

const CUISINES = ["Balanced", "Mediterranean", "Asian", "Mexican", "Indian", "American"];
const MEALS = ["breakfast", "lunch", "snack", "dinner"];

export default function MealPlanner() {
  const [form, setForm] = useState({ calories: "2000", cuisine: "Balanced", budget: "100", restrictions: "" });
  const [days, setDays] = useState(null);
  const { run, loading, error } = useCall(generateMealPlan);

  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  const make = async (event) => {
    event?.preventDefault();
    const reply = await run(
      Number(form.calories),
      form.cuisine,
      Number(form.budget),
      form.restrictions.trim() || "none"
    );
    if (reply) setDays(reply.days);
  };

  return (
    <div className="plan">
      <h1 tabIndex={-1}>Seven-day plan</h1>
      <form onSubmit={make}>
        <label>
          Calories a day, 800 to 5,000
          <input type="number" min={800} max={5000} required value={form.calories} onChange={set("calories")} />
        </label>
        <label>
          Cuisine
          <select value={form.cuisine} onChange={set("cuisine")}>
            {CUISINES.map((cuisine) => (
              <option key={cuisine}>{cuisine}</option>
            ))}
          </select>
        </label>
        <label>
          Budget for the week in US dollars, 20 to 500
          <input type="number" min={20} max={500} required value={form.budget} onChange={set("budget")} />
        </label>
        <label>
          Restrictions, such as vegan or no nuts
          <input type="text" maxLength={200} value={form.restrictions} onChange={set("restrictions")} />
        </label>
        <button type="submit" className="main-action" disabled={loading}>
          {loading ? "Making the plan…" : "Make a plan"}
        </button>
      </form>
      <ErrorLine error={error} onRetry={() => make()} />
      <div aria-live="polite">
        {days && (
          <ol className="plan-days">
            {days.map((day) => (
              <li key={day.day}>
                <h2>Day {day.day}</h2>
                <dl>
                  {MEALS.filter((meal) => day.meals?.[meal]).map((meal) => (
                    <div key={meal}>
                      <dt>{meal}</dt>
                      <dd>
                        {day.meals[meal].name} <span>{whole(day.meals[meal].calories)} kcal</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
