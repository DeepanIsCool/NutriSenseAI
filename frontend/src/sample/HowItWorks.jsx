/**
 * What the server does behind each part of the app, with the text it sends.
 * server-texts.json is written from the backend's own code; a backend test fails if it drifts.
 */
import React from "react";
import serverTexts from "./server-texts.json";
import { oneDecimal } from "../utils/format";
import { coachPrompt, ingredients, readMeal, together } from "./week";

function Part({ title, file, sent, sentLabel, after, children }) {
  return (
    <section className="part">
      <div>
        <h2>{title}</h2>
        <p>{children}</p>
        <p className="file">{file}</p>
      </div>
      <figure>
        <figcaption>{sentLabel}</figcaption>
        <pre tabIndex={0} aria-label={`${title}: ${sentLabel}`}>
          {sent}
        </pre>
        {after && <p>{after}</p>}
      </figure>
    </section>
  );
}

/** One meal added up line by line. */
function workedOut(id) {
  const lines = ingredients(id).map(
    (food) => `${food.name}: ${food.grams} g at ${food.kcalPer100g} kcal per 100 g, ${oneDecimal(food.calories)} kcal`
  );
  return [...lines, `Together: ${together(id)}`].join("\n");
}

/** One line for each part of the request. */
const asLines = (body) =>
  Object.entries(body)
    .map(([name, value]) => `${name}: ${JSON.stringify(value)}`)
    .join("\n");

export default function HowItWorks({ meals, example }) {
  return (
    <div className="how">
      <h1 tabIndex={-1}>How it works</h1>
      <Part title="Reading a photo" file="backend/services/gemini.py" sentLabel="Sent to Gemini with the photo" sent={serverTexts.photo}>
        The server sends the photo to Gemini and checks that every field came back before it stores the meal. The same
        photo is read once and then answered from the store.
      </Part>
      <Part
        title="The coach"
        file="backend/routes/chat.py"
        sentLabel="Sent to Gemini with a question"
        sent={coachPrompt(serverTexts.coach, meals)}
        after="There is no reply here, because the sample does not call Gemini."
      >
        Every question goes out with the names of your last five meals. These five are from the sample week, with
        whatever you added to it.
      </Part>
      <Part title="The seven-day plan" file="backend/routes/plan.py" sentLabel="Sent to Gemini for a plan" sent={serverTexts.plan}>
        The planner takes a calorie goal, a cuisine, a budget and restrictions, and asks for the week as data that the
        page can lay out. The server checks that all seven days came back before it stores the plan.
      </Part>
      <Part
        title="Places near you"
        file="backend/services/maps.py"
        sentLabel="Sent to Google Places, here for a point in Kolkata"
        sent={asLines(serverTexts.places.body)}
      >
        Google searches for restaurants, grocery stores or gyms within two kilometres. It has no filter for healthy
        food.
      </Part>
      <Part
        title="The sample numbers"
        file="frontend/src/sample/foods.json"
        sentLabel={`${readMeal(example).food_name}, added up`}
        sent={workedOut(example)}
      >
        No model made the numbers in this sample. Portions are ours; values per 100 g are from USDA FoodData Central,
        and a test checks that the week adds up the same way on the server.
      </Part>
    </div>
  );
}
