import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import expected from "../sample/expected.json";
import LiveWeek from "../components/LiveWeek";
import { fetchWeek, scanFoodImage } from "../utils/api";

jest.mock("../utils/api", () => ({ fetchWeek: jest.fn(), scanFoodImage: jest.fn() }));

const reading = {
  food_name: "Idli and sambar", calories: 320, protein_g: 11, carbs_g: 60, fat_g: 4, allergens: ["mustard"], confidence: 0.62,
};

beforeEach(() => {
  URL.createObjectURL = jest.fn(() => "blob:preview");
  URL.revokeObjectURL = jest.fn();
});

const choose = (file) => fireEvent.change(screen.getByLabelText(/choose a meal photo/i), { target: { files: [file] } });

test("a week that cannot load says so and can be tried again", async () => {
  fetchWeek.mockRejectedValueOnce(new Error("The week could not be loaded: the server did not answer."));
  render(<LiveWeek />);
  expect(await screen.findByRole("alert")).toHaveTextContent("The week could not be loaded");
  fetchWeek.mockResolvedValueOnce(expected.week);
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Today: 1,046 of 2,000 kcal");
});

test("reading a photo shows the reading and loads the week again", async () => {
  fetchWeek.mockResolvedValueOnce(expected.week).mockResolvedValueOnce(expected.week_after_adding);
  scanFoodImage.mockResolvedValueOnce(reading);
  render(<LiveWeek />);
  await screen.findByRole("heading", { level: 1 });
  choose(new File(["x"], "meal.jpg", { type: "image/jpeg" }));
  fireEvent.click(screen.getByRole("button", { name: "Read this photo" }));
  const shown = await screen.findByRole("region", { name: "Idli and sambar" });
  expect(shown).toHaveTextContent("The model puts its own confidence at 62%");
  await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Today: 1,684 of 2,000 kcal"));
  expect(fetchWeek).toHaveBeenCalledTimes(2);
});

test("a photo over 5 MB is refused before it is sent", async () => {
  fetchWeek.mockResolvedValueOnce(expected.week);
  render(<LiveWeek />);
  await screen.findByRole("heading", { level: 1 });
  const big = new File(["x"], "meal.jpg", { type: "image/jpeg" });
  Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });
  choose(big);
  expect(screen.getByRole("alert")).toHaveTextContent("larger than 5 MB");
  expect(screen.queryByRole("button", { name: "Read this photo" })).toBeNull();
  expect(scanFoodImage).not.toHaveBeenCalled();
});

test.each([
  ["a PDF", new File(["x"], "menu.pdf", { type: "application/pdf" })],
  ["a file the browser cannot name", new File(["x"], "meal", { type: "" })],
])("%s is refused before it is sent, and the types that work are named", async (_, file) => {
  fetchWeek.mockResolvedValueOnce(expected.week);
  render(<LiveWeek />);
  await screen.findByRole("heading", { level: 1 });
  choose(file);
  expect(screen.getByRole("alert")).toHaveTextContent("JPEG, PNG or WebP");
  expect(screen.queryByRole("img", { name: "The meal you chose" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Read this photo" })).toBeNull();
  // A photo that works clears the message.
  choose(new File(["x"], "meal.webp", { type: "image/webp" }));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByRole("button", { name: "Read this photo" })).toBeInTheDocument();
});

test("a new account with no meals is told what to do", async () => {
  const empty = {
    ...expected.week, days_logged: 0,
    days: expected.week.days.map((d) => ({ ...d, meals: 0, calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 })),
  };
  fetchWeek.mockResolvedValueOnce(empty);
  render(<LiveWeek />);
  expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Today: nothing logged");
});
