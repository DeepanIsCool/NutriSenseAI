/**
 * Calls to the NutriSense backend. Every call carries the Firebase ID token of the signed-in
 * user; the server reads the user from it, so no call sends a user id.
 */
import { auth } from "./firebaseConfig";

const BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:8000/api";

const REASONS = {
  401: "your sign-in has expired. Sign out and sign in again",
  413: "it is larger than 5 MB",
};

async function call(path, init, failure) {
  const token = await auth.currentUser?.getIdToken();
  let reply;
  try {
    reply = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { ...init?.headers, Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new Error(`${failure}: the server did not answer.`);
  }
  if (!reply.ok) throw new Error(`${failure}: ${REASONS[reply.status] ?? `the server answered ${reply.status}`}.`);
  return reply.json();
}

const post = (path, body, failure) =>
  call(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, failure);

/** Send a meal photo; the reading that comes back is already stored in the week. */
export function scanFoodImage(photo) {
  const body = new FormData();
  body.append("file", photo);
  return call("/scan/", { method: "POST", body }, "The photo could not be read");
}

/** Ask the coach. The server adds the last five meals to the question. */
export const chatWithCoach = (message, userGoal, dietaryRestrictions) =>
  post(
    "/chat/",
    { message: message.slice(0, 500), user_goal: userGoal, dietary_restrictions: dietaryRestrictions },
    "The coach could not answer"
  );

/** Ask for a seven-day plan. */
export const generateMealPlan = (calorieGoal, cuisinePreference, budgetUsd, dietaryRestrictions) =>
  post(
    "/plan/",
    {
      calorie_goal: calorieGoal,
      cuisine_preference: cuisinePreference,
      budget_usd: budgetUsd,
      dietary_restrictions: dietaryRestrictions,
    },
    "The plan could not be made"
  );

/** Places of one type near a point: restaurant, grocery_store or gym. */
export const findNearbyPlaces = (lat, lng, type = "restaurant") =>
  call(`/places/?${new URLSearchParams({ lat, lng, type })}`, undefined, "The search failed");

/** Seven dated days ending today, in the browser's own time zone. */
export const fetchWeek = () =>
  call(
    `/dashboard/?${new URLSearchParams({ tz_offset_minutes: -new Date().getTimezoneOffset() })}`,
    undefined,
    "The week could not be loaded"
  );
