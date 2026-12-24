import { chatWithCoach, fetchWeek, findNearbyPlaces, generateMealPlan, scanFoodImage } from "../utils/api";
import { auth } from "../utils/firebaseConfig";

jest.mock("../utils/firebaseConfig", () => ({ auth: { currentUser: null } }));

const answer = (status, body = {}) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

beforeEach(() => {
  auth.currentUser = { getIdToken: () => Promise.resolve("the-token") };
  global.fetch = jest.fn(() => answer(200));
});

test("every call carries the sign-in token and none carries a user id", async () => {
  await scanFoodImage(new File(["x"], "meal.jpg"));
  await chatWithCoach("What now?", "maintain weight", "none");
  await generateMealPlan(2000, "Indian", 100, "none");
  await findNearbyPlaces(22.5, 88.3, "gym");
  await fetchWeek();
  expect(fetch).toHaveBeenCalledTimes(5);
  for (const [url, init] of fetch.mock.calls) {
    expect(init.headers.Authorization).toBe("Bearer the-token");
    expect(url + (typeof init.body === "string" ? init.body : "")).not.toMatch(/user_id/);
    if (init.body instanceof FormData) expect(init.body.has("user_id")).toBe(false);
  }
});

test("the week is asked for in the browser's own time zone", async () => {
  const india = jest.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(-330);
  await fetchWeek();
  india.mockRestore();
  expect(new URL(fetch.mock.calls[0][0]).searchParams.get("tz_offset_minutes")).toBe("330");
});

test.each([
  [401, /sign out and sign in again/i],
  [413, /larger than 5 MB/],
  [502, /could not be read.*502/i],
])("a %s says what failed", async (status, message) => {
  fetch.mockImplementation(() => answer(status));
  await expect(scanFoodImage(new File(["x"], "meal.jpg"))).rejects.toThrow(message);
});

test("a server that does not answer is named as the cause", async () => {
  fetch.mockImplementation(() => Promise.reject(new TypeError("Failed to fetch")));
  await expect(fetchWeek()).rejects.toThrow("The week could not be loaded: the server did not answer.");
});
