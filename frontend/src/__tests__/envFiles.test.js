/** Create React App reads env files from frontend/ only, so its settings must be documented there. */
import fs from "fs";
import path from "path";

const root = path.resolve(__dirname, "../..");
const names = (file) => [...fs.readFileSync(path.join(root, file), "utf8").matchAll(/^([A-Z_]+)=/gm)].map((m) => m[1]);

function used(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const at = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : used(at);
    return [...fs.readFileSync(at, "utf8").matchAll(/process\.env\.(REACT_APP_[A-Z_]+)/g)].map((m) => m[1]);
  });
}

test("every setting the front end reads is in frontend/.env.example", () => {
  expect(names(".env.example").sort()).toEqual([...new Set(used(path.join(root, "src")))].sort());
});

test("the root file, which the front end never sees, holds none of them", () => {
  expect(names("../.env.example").filter((name) => name.startsWith("REACT_APP_"))).toEqual([]);
});
