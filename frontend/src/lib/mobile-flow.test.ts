import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMobileFlow, phoneGallery } from "./mobile-flow.ts";

const entries = ["screens/01-browse.html", "screens/02-detail.html", "screens/03-saved.html"].map((path, i) => ({ path, revision: i + 1 }));
const { screens } = phoneGallery(entries);
const steps = [1, 0, 2].map((i, pos) => ({
  screen: entries[i].path, revision: entries[i].revision, html: `<html><body>Draft ${i}</body></html>`,
  ...(pos < 2 ? { action: ["View details", "Save"][pos] } : {}),
}));
const ready = { status: "ready", scope: "structure_only", version: 1, manifestRevision: 7, steps };

test("only a saved design/flow.json opts a gallery into a prototype", () => {
  const file = { path: "design/flow.json", revision: 7 };
  assert.equal(phoneGallery(entries).flowRevision, undefined);
  assert.equal(phoneGallery([...entries, { ...file, kind: "dir" }]).flowRevision, undefined);
  assert.equal(phoneGallery([...entries, { ...file, path: "other/flow.json" }]).flowRevision, undefined);
  assert.deepEqual(phoneGallery([...entries, file]), { screens, flowRevision: 7 });
});

test("the player follows manifest order rather than filename order", () => {
  assert.deepEqual(parseMobileFlow(ready, screens, 7), steps);
  assert.equal(parseMobileFlow(ready, screens, 8), null);
});

test("missing, ambiguous or stale screen references do not produce a partial flow", () => {
  assert.equal(parseMobileFlow(ready, screens.slice(1)), null);
  for (const patch of [
    { revision: 0 }, { revision: 77 }, { html: "" }, { screen: steps[1].screen },
    { screen: "screens/../index.html" }, { screen: "https://example.test/app.html" },
    { action: " " }, { action: "x".repeat(61) },
  ]) {
    const changed = [{ ...steps[0], ...patch }, ...steps.slice(1)];
    assert.equal(parseMobileFlow({ ...ready, steps: changed }, screens), null);
  }
});

test("an invalid response, wrong scope or action on the final screen is not playable", () => {
  for (const value of [
    null, { status: "missing" }, { ...ready, status: "invalid" }, { ...ready, version: 2 },
    { ...ready, scope: "text" }, { ...ready, steps: steps.slice(1) },
    { ...ready, steps: [steps[0], steps[1], { ...steps[2], action: "More" }] },
  ]) assert.equal(parseMobileFlow(value, screens), null);
});
