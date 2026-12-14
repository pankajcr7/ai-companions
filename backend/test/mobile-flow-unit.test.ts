import { expect, test } from "vitest";
import { MobileFlow } from "../src/goals/mobile-flow.js";

const start = { screen: "screens/01-browse.html", action: "View details" };
const middle = { screen: "screens/02-detail.html", action: "Save" };
const end = { screen: "screens/03-saved.html" };
const flow = { version: 1, steps: [start, middle, end] };

test("a prototype is an ordered path of local screens with actions except on the terminal screen", () => {
  expect(MobileFlow.parse(flow)).toEqual(flow);
  const steps = Array.from({ length: 7 }, (_, i) => ({ screen: `screens/card-${i}.html`, action: "Next" }));
  expect(MobileFlow.safeParse({ version: 1, steps: [...steps, end] }).success).toBe(true);
});

test.each([
  "https://example.test/screen.html",
  "screens/../index.html",
  "screens/archive/old.html",
  "screens/guide.md",
  "index.html",
  "screens/card.html?view=phone",
])("rejects an out-of-scope screen reference: %s", (screen) => {
  expect(MobileFlow.safeParse({ ...flow, steps: [{ ...start, screen }, middle, end] }).success).toBe(false);
});

test.each([
  ["unsupported version", { ...flow, version: 2 }],
  ["extra document key", { ...flow, href: "screens/other.html" }],
  ["only two screens", { ...flow, steps: [start, end] }],
  ["nine screens", { ...flow, steps: [...Array.from({ length: 8 }, (_, i) => ({ screen: `screens/s${i}.html`, action: "Next" })), end] }],
  ["repeated screen", { ...flow, steps: [start, { ...middle, screen: start.screen }, end] }],
  ["case-only duplicate", { ...flow, steps: [start, { ...middle, screen: "screens/01-Browse.html" }, end] }],
  ["no action", { ...flow, steps: [start, { screen: middle.screen }, end] }],
  ["blank action", { ...flow, steps: [start, { ...middle, action: "  " }, end] }],
  ["oversized action", { ...flow, steps: [start, { ...middle, action: "x".repeat(61) }, end] }],
  ["ambiguous destination", { ...flow, steps: [{ ...start, href: end.screen }, middle, end] }],
  ["action after completion", { ...flow, steps: [start, middle, { ...end, action: "Continue" }] }],
])("rejects %s", (_, value) => {
  expect(MobileFlow.safeParse(value).success).toBe(false);
});
