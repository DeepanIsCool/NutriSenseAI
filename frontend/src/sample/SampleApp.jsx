/**
 * The sample week: no login, no key and no request to any server. Meals tapped here live in
 * memory; a reload or Start over brings the prepared week back.
 */
import React, { useMemo, useRef, useState } from "react";
import Reading from "../components/Reading";
import Shell, { SOURCE_URL } from "../components/Shell";
import WeekView from "../components/WeekView";
import useHashView from "../hooks/useHashView";
import { countRepeats, lowerFirst, oneDecimal, timesInWords, whole } from "../utils/format";
import HowItWorks from "./HowItWorks";
import Plate from "./Plate";
import { GOAL, SHELF, ingredients, mealDate, readMeal, sampleMeals, together, weekSummary } from "./week";

const PAGES = [
  { id: "this-week", label: "This week" },
  { id: "how-it-works", label: "How it works" },
];

function Ingredients({ meal }) {
  return (
    <details className="ingredients">
      <summary>What went into this number</summary>
      <ul>
        {ingredients(meal).map((food) => (
          <li key={food.key}>
            <a href={`https://fdc.nal.usda.gov/food-details/${food.fdcId}/nutrients`}>{food.name}</a>{" "}
            <span>{food.grams} g</span> <span>{oneDecimal(food.calories)} kcal</span>
          </li>
        ))}
      </ul>
      <p>Together {together(meal)}.</p>
      <p>Portions are ours; values per 100 g are from USDA FoodData Central.</p>
    </details>
  );
}

export default function SampleApp({ now: givenNow, tzOffset: givenOffset, hasLive = false }) {
  const view = useHashView(PAGES);
  const [now] = useState(() => givenNow ?? Date.now());
  const tzOffset = givenOffset ?? -new Date(now).getTimezoneOffset();
  const [added, setAdded] = useState([]);
  const [message, setMessage] = useState("");
  const headingRef = useRef(null);

  const meals = useMemo(() => sampleMeals(added, now, tzOffset), [added, now, tzOffset]);
  const week = useMemo(() => weekSummary(meals, now, tzOffset), [meals, now, tzOffset]);
  const latest = added[added.length - 1];

  const total = (ids) => weekSummary(sampleMeals(ids, now, tzOffset), now, tzOffset).days[6].calories;

  const add = (id) => {
    const next = [...added, id];
    const { food_name, calories } = readMeal(id);
    setAdded(next);
    setMessage(
      `${food_name} added: ${whole(calories)} kcal. Today is now ${whole(total(next))} of ${whole(GOAL)} kcal.`
    );
  };

  const startOver = () => {
    setAdded([]);
    setMessage(`Back to the sample week. Today is ${whole(total([]))} of ${whole(GOAL)} kcal.`);
    headingRef.current?.focus();
  };

  const mealNames = (date) =>
    countRepeats(meals.filter((m) => mealDate(m, tzOffset) === date).map((m) => lowerFirst(m.food_name)));

  return (
    <Shell
      pages={PAGES}
      view={view}
      action={hasLive ? <a href="/">Sign in</a> : null}
      note={
        <p>
          <strong>Sample week.</strong> These meals and numbers were prepared in advance: no photo is sent and Gemini
          is not called.
        </p>
      }
    >
      <p role="status" className="sr-only">
        {message}
      </p>
      {view === "how-it-works" ? (
        <HowItWorks meals={meals} example={latest ?? SHELF[0]} />
      ) : (
        <WeekView week={week} goal={GOAL} mealNames={mealNames} headingRef={headingRef}>
          <h2>Tap a meal to add it to today</h2>
          <ul className="shelf">
            {SHELF.map((id) => {
              const times = added.filter((a) => a === id).length;
              return (
                <li key={id}>
                  <button type="button" onClick={() => add(id)}>
                    <Plate meal={id} />
                    <span className="sr-only">Add </span>
                    <span>{readMeal(id).food_name}</span>
                    {times > 0 && <span className="added">{times === 1 ? "Added" : `Added ${timesInWords(times)}`}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          {latest && (
            <>
              <Reading reading={readMeal(latest)} note="Added to today">
                <Ingredients key={added.length} meal={latest} />
              </Reading>
              <button type="button" className="quiet" onClick={startOver}>
                Start over
              </button>
            </>
          )}
          <p className="aside">
            {hasLive ? (
              <>
                To read your own photos, <a href="/">sign in</a>.
              </>
            ) : (
              <>
                Reading your own photos needs the full app with its own Gemini key. The{" "}
                <a href={SOURCE_URL}>source code</a> has the steps.
              </>
            )}
          </p>
        </WeekView>
      )}
    </Shell>
  );
}
