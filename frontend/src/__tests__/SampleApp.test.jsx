import { fireEvent, render, screen, within } from "@testing-library/react";
import SampleApp from "../sample/SampleApp";
import serverTexts from "../sample/server-texts.json";
import { SHELF, readMeal } from "../sample/week";

const NOW = Date.parse("2026-12-24T09:00:00Z");

beforeEach(() => {
  window.location.hash = "";
  global.fetch = jest.fn();
});

afterEach(() => {
  expect(global.fetch).not.toHaveBeenCalled();
});

const open = (props) => render(<SampleApp now={NOW} tzOffset={330} {...props} />);
const heading = () => screen.getByRole("heading", { level: 1 });
const todayBowl = () => screen.getAllByRole("radio")[6].closest("label");
const discOf = (bowl) => Number(bowl.querySelector("[data-disc]").getAttribute("data-disc"));

test("it says on screen that the week is a sample", () => {
  open();
  expect(screen.getByText(/meals and numbers were prepared in advance/i)).toBeInTheDocument();
  expect(screen.getByText(/no photo is sent and Gemini is not called/i)).toBeInTheDocument();
});

test("tapping a meal changes today's total, bowl, macros and table, and is announced", () => {
  open();
  expect(heading()).toHaveTextContent("Today: 1,046 of 2,000 kcal");
  const before = discOf(todayBowl());

  fireEvent.click(screen.getByRole("button", { name: /fish, potato and rice/i }));

  expect(heading()).toHaveTextContent("Today: 1,684 of 2,000 kcal");
  expect(todayBowl()).toHaveTextContent("1,684");
  expect(discOf(todayBowl()) ** 2 / before ** 2).toBeCloseTo(1684 / 1046);
  expect(screen.getByRole("status")).toHaveTextContent(
    "Fish, potato and rice added: 638 kcal. Today is now 1,684 of 2,000 kcal."
  );
  fireEvent.click(screen.getByText("Show as a table"));
  const row = screen.getByRole("row", { name: /today/i });
  expect(within(row).getAllByRole("cell").map((c) => c.textContent)).toEqual(["3", "1,684", "218.8", "84.5", "50.0"]);
});

test("the reading lists what went into the number and which allergens the foods carry", () => {
  open();
  fireEvent.click(screen.getByRole("button", { name: /rice, dal and a boiled egg/i }));
  const reading = screen.getByRole("region", { name: /rice, dal and a boiled egg/i });
  expect(reading).toHaveTextContent("556 kcal");
  expect(reading).toHaveTextContent("Contains egg and mustard");
  expect(reading).toHaveTextContent(/Rice, cooked.*200 g.*260/);
  expect(reading).not.toHaveTextContent(/confidence/i);
});

const goTo = (hash) => {
  window.location.hash = hash;
  fireEvent(window, new HashChangeEvent("hashchange"));
};

/** Adds the printed kcal lines the way a visitor would, and reads the two totals printed below them. */
function addUp(lines, total) {
  const sum = lines.reduce((all, line) => all + Number(line.match(/([\d.]+) kcal$/)[1]), 0);
  const [, exact, rounded] = total.match(/Together:? ([\d.]+) kcal, rounded to (\d+)/);
  return { sum: sum.toFixed(1), exact, rounded: Number(rounded) };
}

test.each(SHELF)("the lines printed for %s add up to the total printed below them", (id) => {
  const { food_name, calories } = readMeal(id);
  open();
  fireEvent.click(screen.getByRole("button", { name: new RegExp(food_name, "i") }));
  const reading = screen.getByRole("region", { name: food_name });
  const inReading = addUp(
    [...reading.querySelectorAll("li")].map((li) => li.textContent),
    within(reading).getByText(/^Together/).textContent
  );
  expect(inReading).toEqual({ sum: inReading.exact, exact: inReading.exact, rounded: calories });

  goTo("#how-it-works");
  const lines = screen.getByLabelText(/^The sample numbers/).textContent.trim().split("\n");
  expect(addUp(lines.slice(0, -1), lines[lines.length - 1])).toEqual(inReading);
});

test("the key says from where a disc stops growing", () => {
  open();
  expect(screen.getByText(/One bowl per day/)).toHaveTextContent(/the more calories, up to 3,000 kcal\. The dashed ring is 2,000 kcal/);
});

test("the skip link moves the keyboard to the content and leaves the address alone", () => {
  goTo("#how-it-works");
  const { unmount } = open();
  const skip = screen.getByRole("link", { name: "Skip to the content" });
  expect(document.querySelector("a")).toBe(skip);
  // fireEvent answers false when the page stopped the browser from following the link.
  expect(fireEvent.click(skip)).toBe(false);
  expect(screen.getByRole("main")).toHaveFocus();
  expect(window.location.hash).toBe("#how-it-works");
  unmount();
  open();
  expect(heading()).toHaveTextContent("How it works");
});

test("a past day can be picked, and adding a meal returns to today", () => {
  open();
  fireEvent.click(screen.getAllByRole("radio")[5]);
  expect(heading()).toHaveTextContent("Wed 23: 2,298 of 2,000 kcal");
  fireEvent.click(screen.getAllByRole("radio")[3]);
  expect(heading()).toHaveTextContent("Mon 21: nothing logged");
  expect(screen.queryByText(/0 meals/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /banana and peanuts/i }));
  expect(heading()).toHaveTextContent("Today: 1,321 of 2,000 kcal");
});

test("Start over brings the sample back and keeps the keyboard's place", () => {
  open();
  expect(screen.queryByRole("button", { name: "Start over" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /rajma and rice/i }));
  fireEvent.click(screen.getByRole("button", { name: /rajma and rice/i }));
  expect(heading()).toHaveTextContent("Today: 2,268 of 2,000 kcal");
  expect(screen.getByText(/^4 meals: .*; rajma and rice, twice$/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Start over" }));
  expect(heading()).toHaveTextContent("Today: 1,046 of 2,000 kcal");
  expect(screen.queryByRole("button", { name: "Start over" })).toBeNull();
  expect(document.activeElement).not.toBe(document.body);
});

test("How it works shows the backend's own prompt with the meal just added", () => {
  open();
  fireEvent.click(screen.getByRole("button", { name: /fish, potato and rice/i }));
  goTo("#how-it-works");
  expect(heading()).toHaveTextContent("How it works");
  expect(screen.getByText(/Recent meals: Fish, potato and rice; Rice, dal and a boiled egg/)).toBeInTheDocument();
  expect(screen.getByText(serverTexts.photo)).toBeInTheDocument();
  expect(screen.getByText(/There is no reply here/)).toBeInTheDocument();
  expect(screen.getByText(/Rice, cooked: 220 g at 130 kcal per 100 g, 286\.0 kcal/)).toBeInTheDocument();

  // A hash that names no page changes nothing.
  goTo("#main-content");
  expect(heading()).toHaveTextContent("How it works");

  goTo("#this-week");
  expect(heading()).toHaveTextContent("Today: 1,684 of 2,000 kcal");
});

test("a sign-in link is shown only when this build has a live version", () => {
  const { unmount } = open();
  expect(screen.queryByRole("link", { name: /sign in/i })).toBeNull();
  unmount();
  open({ hasLive: true });
  expect(screen.getAllByRole("link", { name: /sign in/i }).length).toBeGreaterThan(0);
});
