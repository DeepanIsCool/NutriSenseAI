/** Holds the sample's arithmetic to expected.json, which the backend tests write from the real code. */
import expected from "../sample/expected.json";
import serverTexts from "../sample/server-texts.json";
import sample from "../sample/meals.json";
import { coachPrompt, readMeal, sampleMeals, weekSummary } from "../sample/week";

const now = Date.parse(expected.now_utc);
const offset = expected.tz_offset_minutes;

test("every meal reads the same as in the backend", () => {
  for (const id of Object.keys(sample.meals)) expect(readMeal(id)).toEqual(expected.readings[id]);
});

test("the week adds up the same as in the backend", () => {
  expect(weekSummary(sampleMeals([], now, offset), now, offset)).toEqual(expected.week);
});

test("a meal added today changes today and the averages the same way", () => {
  expect(weekSummary(sampleMeals([expected.added], now, offset), now, offset)).toEqual(expected.week_after_adding);
});

test("the coach prompt holds the five latest meals, newest first", () => {
  expect(coachPrompt(serverTexts.coach, sampleMeals([expected.added], now, offset))).toBe(
    expected.coach_prompt_after_adding
  );
});

test("the week ends today at any hour and in any zone", () => {
  for (const [time, zone, last] of [
    ["2026-12-31T18:45:00Z", 330, "2027-01-01"], // 00:15 in Kolkata
    ["2026-12-31T18:15:00Z", 330, "2026-12-31"],
    ["2026-03-01T02:00:00Z", -480, "2026-02-28"],
  ]) {
    const at = Date.parse(time);
    const week = weekSummary(sampleMeals([], at, zone), at, zone);
    expect(week.days).toHaveLength(7);
    expect(week.days[6].date).toBe(last);
    expect(week.days.map((d) => d.meals)).toEqual([3, 4, 4, 0, 4, 4, 2]);
  }
});
