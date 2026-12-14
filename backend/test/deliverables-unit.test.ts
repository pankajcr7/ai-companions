import { expect, test } from "vitest";
import { inferDeliverableKinds, readManifest, resolveManifest, taskRows } from "../src/goals/deliverables.js";
import { Plan } from "../src/goals/plan.js";

test.each([
  { text: "Design a mobile banking app", kinds: ["mobile_design"] },
  { text: "Design iOS and Android screens for booking", kinds: ["mobile_design"] },
  { text: "Build my web app and design a companion mobile app", kinds: ["website", "mobile_design"] },
  { text: "Design a mobile app: adapt the existing web app", kinds: ["mobile_design"] },
  { text: "Mobile app design changes: match our website", kinds: ["mobile_design"] },
  { text: "Build a full-stack web app and design Android screens", kinds: ["full_stack_web", "mobile_design"] },
  { text: "Create a SaaS dashboard with authentication and PostgreSQL", kinds: ["full_stack_web"] },
  { text: "Build a website without a backend", kinds: ["website"] },
  { text: "Design a landing page for my mobile app", kinds: ["website"] },
  { text: "Build a mobile-friendly website", kinds: ["website"] },
  { text: "Make an iOS app for my bakery", kinds: [] },
  { text: "Build an app", kinds: [] },
  { text: "Write launch copy for my Android app", kinds: [] },
])("routes $text", ({ text, kinds }) => {
  expect(inferDeliverableKinds(text).sort()).toEqual([...kinds].sort());
});

const task = (deliverable: string) => ({ agentId: "a", title: "Build it", instructions: "Use the brief", criteria: ["Complete"], deliverable });

test("older planner replies can split a mixed request from clear task paths, not from array order", () => {
  const text = "Build my website and design a companion mobile app";
  const plan = Plan.parse({ tasks: [task("screens/01-home.html"), task("index.html")] });
  const result = resolveManifest(text, plan);
  expect(result).toMatchObject({ source: "inferred", byTask: ["mobile_design", "website"] });
  expect(typeof resolveManifest(text, Plan.parse({ tasks: [task("One item"), task("Another item")] }))).toBe("string");
});

test("stored assignments must still fit all task positions; unrelated context is not a plan", () => {
  const plan = Plan.parse({ tasks: [task("index.html"), task("style.css")] });
  const manifest = resolveManifest("Build a website", plan);
  if (!manifest || typeof manifest === "string") throw new Error("Expected an inferred website manifest");
  const rows = taskRows("g", plan, manifest).map((t) => ({ position: t.position, contextRevisions: t.contextRevisions ?? {} }));
  expect(readManifest([...rows].reverse())).toEqual(manifest);
  expect(readManifest(rows.slice(0, 1))).toBeNull();
  expect(readManifest([{ position: 0, contextRevisions: { ".company/brief.md": 2 } }])).toBeNull();
});

test("the planner may not turn screen design into a website or mistake a native build for HTML design", () => {
  const web = Plan.parse({ deliverables: [{ kind: "website" }], tasks: [{ ...task("index.html"), deliverableKind: "website" }] });
  const phone = Plan.parse({ deliverables: [{ kind: "mobile_design" }], tasks: [{ ...task("screens/home.html"), deliverableKind: "mobile_design" }] });
  expect(typeof resolveManifest("Design a mobile app: match our web app", web)).toBe("string");
  expect(typeof resolveManifest("Design iOS and Android screens for booking", web)).toBe("string");
  expect(typeof resolveManifest("Make an iOS app", phone)).toBe("string");
});

test("a single explicit deliverable still requires each task to identify its output", () => {
  expect(Plan.safeParse({ deliverables: [{ kind: "website" }], tasks: [task("index.html")] }).success).toBe(false);
});
