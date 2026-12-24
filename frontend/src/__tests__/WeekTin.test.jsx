import { render, screen } from "@testing-library/react";
import expected from "../sample/expected.json";
import WeekTin, { discRadius, slices, GOAL_RADIUS, FULL_RADIUS } from "../components/WeekTin";

const GOAL = 2000;

test("the disc's area is proportional to the calories", () => {
  const area = (kcal) => discRadius(kcal, GOAL) ** 2;
  expect(area(1000) / area(500)).toBeCloseTo(2);
  expect(area(2400) / area(800)).toBeCloseTo(3);
  expect(discRadius(GOAL, GOAL)).toBeCloseTo(GOAL_RADIUS);
});

test("the disc stops at the bowl's edge from half as much again as the goal", () => {
  expect(discRadius(3000, GOAL)).toBeCloseTo(FULL_RADIUS);
  expect(discRadius(9000, GOAL)).toBeCloseTo(FULL_RADIUS);
});

test("the slices are the energy shares of carbs, protein and fat", () => {
  const shares = slices({ carbs_g: 100, protein_g: 50, fat_g: 20 }); // 400, 200 and 180 kcal
  expect(shares.map((s) => s.macro)).toEqual(["carbs", "protein", "fat"]);
  expect(shares.map((s) => Math.round(s.share * 780))).toEqual([400, 200, 180]);
});

test("every bowl is named by its own date and today stands in the middle", () => {
  render(<WeekTin days={expected.week.days} goal={GOAL} picked="2026-12-24" onPick={() => {}} />);
  const names = screen.getAllByRole("radio").map((r) => r.closest("label").textContent);
  expect(names[0]).toMatch(/1,694.*Fri 18/);
  expect(names[3]).toMatch(/nothing.*Mon 21/);
  expect(names[6]).toMatch(/1,046.*today/);
  expect(screen.getAllByRole("radio")[6].closest("label")).toHaveClass("bowl-today");
  expect(screen.getAllByRole("radio")[6]).toBeChecked();
});

test("a day without meals has an empty bowl", () => {
  const { container } = render(
    <WeekTin days={expected.week.days} goal={GOAL} picked="2026-12-24" onPick={() => {}} />
  );
  const bowls = [...container.querySelectorAll(".bowl")];
  expect(bowls.map((b) => b.querySelectorAll("[data-macro]").length)).toEqual([3, 3, 3, 0, 3, 3, 3]);
});
