import { fireEvent, render, screen } from "@testing-library/react";
import MealPlanner from "../components/MealPlanner";
import { generateMealPlan } from "../utils/api";

jest.mock("../utils/api", () => ({ generateMealPlan: jest.fn() }));

const meal = { name: "Dal and rice", calories: 1450 };
const days = Array.from({ length: 7 }, (_, n) => ({
  day: n + 1,
  meals: { breakfast: meal, lunch: meal, dinner: meal, snack: meal },
}));

test("a plan that could not be made says so, and Try again asks for the same one", async () => {
  generateMealPlan
    .mockRejectedValueOnce(new Error("The plan could not be made: the server answered 502."))
    .mockResolvedValueOnce({ days });
  render(<MealPlanner />);
  fireEvent.click(screen.getByRole("button", { name: "Make a plan" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("The plan could not be made");
  expect(screen.queryByRole("heading", { name: "Day 1" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Day 7" })).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getAllByText("1,450 kcal")).toHaveLength(28);
  expect(generateMealPlan.mock.calls[1]).toEqual(generateMealPlan.mock.calls[0]);
});
