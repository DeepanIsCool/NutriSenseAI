import { render, screen } from "@testing-library/react";
import App from "../App";

const mockAuth = { user: null, loading: false, signIn: jest.fn(), signUp: jest.fn(), logOut: jest.fn() };
jest.mock("../utils/firebaseConfig", () => ({ auth: { currentUser: null } }));
jest.mock("../hooks/useAuth", () => ({ useAuth: () => mockAuth }));

const KEY = "REACT_APP_FIREBASE_API_KEY";
const before = process.env[KEY];

afterEach(() => {
  process.env[KEY] = before;
  if (before === undefined) delete process.env[KEY];
  window.history.replaceState(null, "", "/");
});

test("without a key the sample opens with no login", () => {
  delete process.env[KEY];
  render(<App />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Today:/);
  expect(screen.queryByLabelText("Password")).toBeNull();
});

test("with a key the live app asks for a sign-in and offers the sample", async () => {
  process.env[KEY] = "placeholder";
  render(<App />);
  expect(await screen.findByLabelText("Password")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /sample week/i })).toHaveAttribute("href", "?sample");
});

test("?sample opens the sample in a build with a key", () => {
  process.env[KEY] = "placeholder";
  window.history.replaceState(null, "", "/?sample");
  render(<App />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Today:/);
});
