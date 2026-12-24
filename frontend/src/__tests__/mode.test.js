import { pickMode } from "../utils/mode";

test("a build without a Firebase key opens the sample", () => {
  expect(pickMode({ search: "", firebaseKey: undefined })).toBe("sample");
  expect(pickMode({ search: "", firebaseKey: "" })).toBe("sample");
});

test("a build with a key opens the live app", () => {
  expect(pickMode({ search: "", firebaseKey: "key" })).toBe("live");
  expect(pickMode({ search: "?other=1", firebaseKey: "key" })).toBe("live");
});

test("?sample opens the sample whatever the build has", () => {
  expect(pickMode({ search: "?sample", firebaseKey: "key" })).toBe("sample");
  expect(pickMode({ search: "?sample", firebaseKey: "" })).toBe("sample");
});
