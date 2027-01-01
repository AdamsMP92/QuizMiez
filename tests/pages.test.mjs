import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("The page, sounds, module imports and training data use the same release", () => {
  const version = process.env.PAGES_VERSION ?? "local";
  const html = readFileSync(new URL("../docs/index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("../docs/app.js", import.meta.url), "utf8");

  for (const file of ["styles.css", "app.js", "manifest.json", "icon.svg", "audio/richtig.mp3", "audio/falsch.mp3"]) {
    assert.ok(html.includes(`"${file}?v=${version}"`), file);
    assert.ok(readFileSync(new URL(`../docs/${file}`, import.meta.url)).length > 0, file);
  }
  // The browser doesn't propagate an entry module's query string to its dependencies.
  for (const file of ["./training.mjs", "./math.mjs", "dictionary.json", "quiz/${name}.json", "grammar/${name}.json"]) {
    assert.ok(app.includes(`${file}?v=${version}`), file);
  }
});
