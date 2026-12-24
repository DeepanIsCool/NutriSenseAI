import { act, fireEvent, render, screen } from "@testing-library/react";
import NearbyMap from "../components/NearbyMap";
import { findNearbyPlaces } from "../utils/api";

const mockLoad = jest.fn();
jest.mock("@googlemaps/js-api-loader", () => ({ Loader: function Loader() { this.load = mockLoad; } }));
jest.mock("../utils/api", () => ({ findNearbyPlaces: jest.fn() }));

const PLACES = [
  { name: "Corner Shop", address: "1 Example Road", rating: 4.2, lat: 22.58, lng: 88.37, maps_url: "https://maps.example/a" },
  { name: "New Shop", address: "2 Example Road", rating: null, lat: 22.59, lng: 88.38, maps_url: "https://maps.example/b" },
];
const KEY = "REACT_APP_MAPS_API_KEY";
let markers;

beforeEach(() => {
  jest.useFakeTimers();
  markers = [];
  mockLoad.mockResolvedValue({});
  findNearbyPlaces.mockResolvedValue(PLACES);
  process.env[KEY] = "placeholder";
  window.google = {
    maps: {
      Map: function Map() { this.setCenter = () => {}; this.fitBounds = () => {}; },
      Marker: function Marker(options) { markers.push(options); this.setMap = () => {}; },
      LatLngBounds: function LatLngBounds() { this.extend = () => {}; },
    },
  };
  navigator.geolocation = { getCurrentPosition: (ok) => ok({ coords: { latitude: 22.57, longitude: 88.36 } }) };
});

afterEach(() => {
  jest.useRealTimers();
  delete process.env[KEY];
  delete window.google;
});

async function search() {
  fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
  await act(async () => { jest.runAllTimers(); });
  await act(async () => {});
}

test("each marker stands at its own place", async () => {
  render(<NearbyMap />);
  await search();
  expect(markers.map((m) => [m.title, m.position])).toEqual([
    ["Corner Shop", { lat: 22.58, lng: 88.37 }],
    ["New Shop", { lat: 22.59, lng: 88.38 }],
  ]);
});

test("a place without ratings says so and shows no zero", async () => {
  render(<NearbyMap />);
  await search();
  expect(screen.getByText(/4\.2 of 5/)).toBeInTheDocument();
  expect(screen.getByText(/no ratings/i)).toBeInTheDocument();
  expect(screen.queryByText(/^0/)).toBeNull();
});

test("without a Maps key the list still works and no map is requested", async () => {
  delete process.env[KEY];
  render(<NearbyMap />);
  await search();
  expect(mockLoad).not.toHaveBeenCalled();
  expect(screen.getByRole("link", { name: /corner shop/i })).toBeInTheDocument();
  expect(screen.getByText(/map needs a Google Maps key/i)).toBeInTheDocument();
});

test("a map that cannot load says so and keeps the list", async () => {
  mockLoad.mockRejectedValue(new Error("blocked"));
  render(<NearbyMap />);
  await search();
  expect(screen.getByText(/map could not be loaded/i)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /corner shop/i })).toBeInTheDocument();
});

test("only the latest search is shown when an earlier one answers late", async () => {
  let answerFirst;
  findNearbyPlaces
    .mockImplementationOnce(() => new Promise((resolve) => { answerFirst = resolve; }))
    .mockResolvedValueOnce([PLACES[1]]);
  render(<NearbyMap />);
  await search();
  fireEvent.click(screen.getByRole("radio", { name: "Gyms" }));
  await act(async () => { jest.runAllTimers(); });
  await act(async () => { answerFirst([PLACES[0]]); });
  expect(screen.queryByRole("link", { name: /corner shop/i })).toBeNull();
  expect(screen.getByRole("link", { name: /new shop/i })).toBeInTheDocument();
});
