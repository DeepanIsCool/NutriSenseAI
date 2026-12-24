/**
 * The sample week: readings worked out from portions and USDA values, and the same day-by-day
 * sums as backend/utils/week.py. backend/tests/test_sample_contract.py holds the two together.
 */
import foods from "./foods.json";
import sample from "./meals.json";
import { oneDecimal } from "../utils/format";

const MINUTE = 60000;
const DAY = 24 * 60 * MINUTE;
const MACROS = ["protein_g", "carbs_g", "fat_g"];

export const GOAL = sample.goal_kcal;
export const SHELF = sample.shelf;

/** Rounds halves up, as the backend does. */
function halfUp(value, digits = 0) {
  const factor = 10 ** digits;
  return Math.floor(value * factor + 0.5) / factor;
}

/**
 * The foods in a meal, with their weight and their part of the energy. One decimal, because
 * whole numbers would not always add up to the meal's total.
 */
export function ingredients(id) {
  return Object.entries(sample.meals[id].grams).map(([key, grams]) => ({
    key,
    grams,
    name: foods[key].name,
    fdcId: foods[key].fdc_id,
    kcalPer100g: foods[key].kcal,
    calories: halfUp((foods[key].kcal * grams) / 100, 1),
  }));
}

/** The line under a meal's foods: what they add up to, and the whole number the page uses. */
export function together(id) {
  const sum = ingredients(id).reduce((all, food) => all + food.calories, 0);
  return `${oneDecimal(sum)} kcal, rounded to ${readMeal(id).calories}`;
}

/** A meal in the shape the live app gets back for a photo, without a confidence: no model ran. */
export function readMeal(id) {
  const { name, grams } = sample.meals[id];
  const portions = Object.entries(grams);
  const total = (field) => portions.reduce((sum, [key, g]) => sum + (foods[key][field] * g) / 100, 0);
  return {
    food_name: name,
    calories: halfUp(total("kcal")),
    ...Object.fromEntries(MACROS.map((field) => [field, halfUp(total(field), 1)])),
    allergens: [...new Set(portions.flatMap(([key]) => foods[key].allergens))].sort(),
  };
}

const isoUtc = (ms) => new Date(ms).toISOString().slice(0, 19);
const localDate = (ms, offset) => new Date(ms + offset * MINUTE).toISOString().slice(0, 10);

/** The prepared meals, then the ones added on this page, each with the UTC time it is filed under. */
export function sampleMeals(addedIds, now, tzOffset) {
  const midnight = Math.floor((now + tzOffset * MINUTE) / DAY) * DAY - tzOffset * MINUTE;
  const prepared = sample.week.map(({ days_ago, at, meal }) => {
    const [hours, minutes] = at.split(":").map(Number);
    return { ...readMeal(meal), logged_at: isoUtc(midnight - days_ago * DAY + (hours * 60 + minutes) * MINUTE) };
  });
  return [...prepared, ...addedIds.map((id) => ({ ...readMeal(id), logged_at: isoUtc(now) }))];
}

/** Seven dated days ending today, and averages over the days that have meals. */
export function weekSummary(meals, now, tzOffset) {
  const days = Array.from({ length: 7 }, (_, n) => ({
    date: localDate(now - (6 - n) * DAY, tzOffset),
    meals: 0,
    calories: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
  }));
  for (const meal of meals) {
    const day = days.find((d) => d.date === mealDate(meal, tzOffset));
    if (!day) continue;
    day.meals += 1;
    for (const field of ["calories", ...MACROS]) day[field] += meal[field];
  }
  const logged = days.filter((d) => d.meals);
  const average = (field, digits) =>
    logged.length ? halfUp(logged.reduce((sum, d) => sum + d[field], 0) / logged.length, digits) : 0;
  const averages = {
    avg_calories: average("calories", 0),
    ...Object.fromEntries(MACROS.map((field) => [`avg_${field}`, average(field, 1)])),
  };
  for (const day of days) for (const field of MACROS) day[field] = halfUp(day[field], 1);
  return { days, days_logged: logged.length, ...averages };
}

export const mealDate = (meal, tzOffset) => localDate(Date.parse(`${meal.logged_at}Z`), tzOffset);

/** The backend's coach prompt with the five latest meal names in it, newest first. */
export function coachPrompt(template, meals) {
  const latest = [...meals].reverse().slice(0, 5).map((m) => m.food_name);
  return template.replace("{recent_meals}", latest.join("; "));
}
