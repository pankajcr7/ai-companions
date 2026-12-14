import { afterAll, afterEach, expect, test, vi } from "vitest";
import { prisma } from "../src/db.js";
import * as website from "../src/goals/website-review.js";
import { mockPair } from "./fixtures/website-review.js";
import { makeApp } from "./helpers.js";
import { company, fakeLLM, fence, systemOf, userOf, waitFor } from "./goal-helpers.js";

vi.setConfig({ testTimeout: 240_000 });
const llm = await fakeLLM();
const app = await makeApp();
afterEach(() => { vi.restoreAllMocks(); });
afterAll(async () => {
  await llm.close();
  await app.close();
});

type Co = Awaited<ReturnType<typeof company>>;
const mixed = "Build my web app and design a companion mobile app";
const task = (agentId: string, title: string, deliverableKind?: string, dependsOn: number[] = []) => ({
  agentId, title, deliverableKind, instructions: "Prepare this part.", deliverable: "One file", criteria: ["Ready for review"], dependsOn,
});
const mixedPlan = (co: Co) => ({
  projectName: "Booking",
  deliverables: [{ kind: "website", title: "Booking site" }, { kind: "mobile_design", title: "Booking screens" }],
  tasks: [task(co.others[0].id, "First part", "website"), task(co.others[1].id, "Second part", "mobile_design", [0])],
});

const isPlan = (s: string) => s.includes("Turn the owner's goal into a plan");
const isReview = (s: string) => s.includes("Review a teammate's finished task");
const isSummary = (s: string) => s.includes("Review each task result");
const isTask = (s: string) => s.includes("Nova assigned you a task");
const urls = (co: Co) => `/api/workspaces/${co.id}/goals`;

async function plan(co: Co, text: string, extra: object = {}) {
  const before = llm.requests.length;
  const res = await co.req("POST", urls(co), { text, newProject: true, ...extra });
  expect(res.statusCode).toBe(201);
  const id = res.json().id as string;
  const path = `${urls(co)}/${id}`;
  const get = async () => (await co.req("GET", path)).json().goal;
  const planned = await waitFor(get, (g) => g.status !== "planning");
  expect(planned, planned.error).toMatchObject({ status: "awaiting_approval" });
  const calls = (match: (s: string) => boolean) => llm.requests.slice(before).filter((r) => match(systemOf(r))).map((r) => systemOf(r) + "\n" + userOf(r));
  return { id, path, planned, get, calls };
}

async function start(co: Co, path: string) {
  expect((await co.req("POST", `${path}/start`)).statusCode).toBe(200);
  const done = await waitFor(async () => (await co.req("GET", path)).json().goal, (g) => ["done", "failed"].includes(g.status));
  expect(done, done.error).toMatchObject({ status: "done" });
  return done;
}

// The provider deliberately approves everything, even if it only saw HTML. Its
// summary cannot certify an installable app or a live API/database integration.
function approval(s: string) {
  if (s.includes("Pick the files")) return fence({ read: [] });
  if (isReview(s)) return fence({ approved: true, fixes: [] });
  if (isSummary(s)) return fence({ summary: "Files prepared.", verdicts: [0, 1].map((position) => ({ position, verdict: "meets", note: "Everything works." })) });
  return "ok";
}

test.each([
  { request: mixed, suggestion: "Build my web app", first: "website" },
  { request: "Build a full-stack web app and design a companion mobile app", suggestion: "Design a mobile booking app", first: "full_stack_web" },
])("home intake retains both outputs when the summary only says: $suggestion", async ({ request, suggestion, first }) => {
  const co = await company(app, llm);
  llm.setScript((s) => {
    // Older planner: paths identify the tasks but do not declare which outputs the owner requested.
    if (isPlan(s)) return fence({ projectName: "Booking", tasks: [
      { ...task(co.others[0].id, "First"), deliverable: "index.html" },
      { ...task(co.others[1].id, "Second"), deliverable: "screens/01-booking.html" },
    ] });
    if (s.includes("When the owner asks for work to be done")) return "On it.\n\n" + fence({ suggest: { goal: suggestion, newProject: true } });
    return "ok";
  });
  const base = `/api/workspaces/${co.id}/conversations`;
  const id = (await co.req("POST", base)).json().id;
  await co.req("POST", `${base}/${id}/messages`, { message: request + ". Private note: Dandelion.", project: { kind: "none" } });
  const gid = (await co.req("GET", `${base}/${id}`)).json().messages.at(-1).goalId;
  expect(gid).toBeTruthy();
  const goal = await waitFor(async () => (await co.req("GET", `${urls(co)}/${gid}`)).json().goal, (g) => g.status !== "planning");
  expect(goal).toMatchObject({
    status: "awaiting_approval",
    deliverables: [{ kind: first }, { kind: "mobile_design" }],
    tasks: [{ deliverableKind: first }, { deliverableKind: "mobile_design" }],
  });
  expect(goal.text).toContain(suggestion);
  expect(goal.text).not.toContain("Dandelion");
});

test("a mixed plan survives editing, execution, the list and the project overview without mixing review lanes", async () => {
  const co = await company(app, llm, "starter", { qualityChecks: true });
  const proposal = mixedPlan(co);
  const capture = vi.spyOn(website, "captureWebsite").mockImplementation(() => mockPair());
  llm.setScript((s, u) => {
    if (isPlan(s)) return fence(proposal);
    if (isTask(s)) {
      const phone = u.includes("YOUR TASK:\nSecond part");
      const path = phone ? "screens/01-booking.html" : "index.html";
      return "Prepared.\n" + fence({ edits: [{ path, content: phone ? "<h1>Choose a time</h1>" : "<h1>Book a table</h1>" }] });
    }
    return approval(s);
  });
  const g = await plan(co, mixed);
  expect(g.calls(isPlan)).toHaveLength(1);
  expect(g.calls(isPlan)[0]).toContain("deliverableKind");
  expect(g.calls(isPlan)[0]).toContain("MOBILE PROTOTYPE:");
  expect(g.planned).toMatchObject({ deliverables: proposal.deliverables, deliverableSource: "planned" });
  const edit = { ...proposal, deliverables: [proposal.deliverables[0], { kind: "mobile_design", title: "Phone flow" }] };
  expect((await co.req("PUT", `${g.path}/plan`, edit)).statusCode).toBe(200);
  expect((await g.get()).deliverables).toEqual(edit.deliverables);
  const done = await start(co, g.path);
  expect(done).toMatchObject({ deliverables: edit.deliverables, deliverableSource: "planned" });
  expect(done.tasks).toHaveLength(2);
  expect(done.tasks[0]).toMatchObject({ deliverableKind: "website", verdict: "meets", review: { scope: "text_and_viewports" } });
  expect(done.tasks[1]).toMatchObject({ deliverableKind: "mobile_design", verdict: "needs_eyes", review: { scope: "text" } });
  expect(done.tasks[1].verdictNote).toMatch(/screen|native|visual|HTML/i);
  expect(capture).toHaveBeenCalledTimes(1);
  expect(capture.mock.calls[0][0].map((file) => file.path)).toEqual(["index.html"]);
  for (const stage of [isTask, isReview]) {
    const prompts = g.calls(stage);
    expect(prompts).toHaveLength(2);
    expect(prompts[0]).toContain("DELIVERABLE TYPE: website");
    expect(prompts[0]).not.toContain("MOBILE SCREEN GUIDE");
    expect(prompts[1]).toContain("DELIVERABLE TYPE: mobile_design");
    expect(prompts[1]).toContain("MOBILE SCREEN GUIDE");
    expect(prompts[1]).toMatch(/do not.*claim native/i);
  }
  expect(g.calls(isSummary)).toHaveLength(1);
  expect(g.calls(isSummary)[0]).toContain("mobile_design");
  const rows = (await co.req("GET", `${urls(co)}?roots=1`)).json().goals;
  expect(rows.find((row: { id: string }) => row.id === g.id)).toMatchObject({ mobile: true, deliverables: edit.deliverables });
  const projects = (await co.req("GET", `/api/workspaces/${co.id}/projects?overview=1`)).json().projects;
  const overview = projects.find((p: { id: string }) => p.id === done.projectId).overview;
  expect(overview).toMatchObject({
    screens: 1,
    goal: { id: g.id, total: 2, done: 2, deliverables: edit.deliverables, deliverableSource: "planned" },
  });
});

test("a review of full-stack source cannot verify runtime behavior", async () => {
  const co = await company(app, llm, "starter", { qualityChecks: true });
  llm.setScript((s) => {
    if (isPlan(s)) return fence({ projectName: "Bookings", deliverables: [{ kind: "full_stack_web" }], tasks: [task(co.others[0].id, "Bookings", "full_stack_web")] });
    if (isTask(s)) return "Prepared a route.\n" + fence({ edits: [{ path: "api/bookings.ts", content: "// Booking route draft" }] });
    return approval(s);
  });
  const g = await plan(co, "Build a full-stack web app for bookings with an API and database");
  expect(g.planned.deliverables).toEqual([{ kind: "full_stack_web", title: "Full-stack web app" }]);
  const done = await start(co, g.path);
  expect(done.tasks[0]).toMatchObject({ deliverableKind: "full_stack_web", verdict: "needs_eyes", review: { scope: "text" } });
  expect(done.tasks[0].verdictNote).toMatch(/runtime|server|database|end-to-end|functional/i);
  expect(g.calls(isTask)[0]).toContain("DELIVERABLE TYPE: full_stack_web");
  expect(g.calls(isReview)[0]).toContain("DELIVERABLE TYPE: full_stack_web");
  expect(g.calls(isSummary)[0]).toContain("full_stack_web");
});

test("an ambiguous mixed plan gets one correction; invalid plan edits are rejected atomically", async () => {
  const co = await company(app, llm);
  const valid = mixedPlan(co);
  let attempts = 0;
  llm.setScript((s) => isPlan(s) ? fence(++attempts === 1 ? { projectName: "Booking", tasks: [task(co.others[0].id, "Do it")] } : valid) : "ok");
  const g = await plan(co, mixed);
  expect(attempts).toBe(2);
  expect(g.calls(isPlan)[1]).toMatch(/couldn't be used/i);
  const [web, phone] = valid.tasks;
  const [site, mobile] = valid.deliverables;
  for (const invalid of [
    { deliverables: [site, site, mobile] },
    { deliverables: [site, { kind: "native_ios" }] },
    { tasks: [web, { ...phone, deliverableKind: "full_stack_web" }] },
    { tasks: [web, { ...phone, deliverableKind: undefined }] },
    { tasks: [web] },
  ]) {
    expect((await co.req("PUT", `${g.path}/plan`, { ...valid, ...invalid })).statusCode).toBe(400);
  }
  expect(await g.get()).toMatchObject({ deliverables: valid.deliverables, tasks: valid.tasks });
});

test("a fresh Mobile App page request takes precedence over web terms and a parent goal", async () => {
  const co = await company(app, llm);
  llm.setScript((s) => isPlan(s) ? fence({ projectName: "Club", tasks: [task(co.others[0].id, "The look")] }) : "ok");
  const old = await plan(co, "Design a mobile banking app");
  expect(old.planned).toMatchObject({ deliverableSource: "inferred", tasks: [{ deliverableKind: "mobile_design" }] });
  await co.req("POST", `${old.path}/cancel`);
  const next = await plan(co, "Design a mobile app: adapt my existing web app", { parentGoalId: old.id });
  expect(next.planned.deliverables).toEqual([{ kind: "mobile_design", title: "Mobile design (HTML)" }]);
  expect(next.calls(isPlan)[0]).toContain("MOBILE APP DESIGN:");
  expect(next.calls(isPlan)[0]).not.toContain("MOBILE APP CHANGES:");
});

test("retrying the first task preserves both assignments when titles say nothing about the outputs", async () => {
  const co = await company(app, llm);
  const proposal = mixedPlan(co);
  let fail = true;
  llm.setScript((s) => {
    if (isPlan(s)) return fence(proposal);
    if (isTask(s)) return fail ? { status: 401, message: "Fake provider unavailable" } : "Draft ready.";
    return approval(s);
  });
  const g = await plan(co, mixed);
  expect((await co.req("POST", `${g.path}/start`)).statusCode).toBe(200);
  const failed = await waitFor(g.get, (goal) => ["failed", "done"].includes(goal.status));
  expect(failed).toMatchObject({ tasks: [{ status: "failed" }, { status: "skipped" }] });
  fail = false;
  expect((await co.req("POST", `${g.path}/tasks/${failed.tasks[0].id}/retry`)).statusCode).toBe(200);
  const retried = await waitFor(g.get, (goal) => ["failed", "done"].includes(goal.status));
  expect(retried).toMatchObject({
    status: "done", deliverables: proposal.deliverables, deliverableSource: "planned",
    tasks: [{ status: "done", deliverableKind: "website" }, { status: "done", deliverableKind: "mobile_design" }],
  });
});

test("a historical text approval cannot certify a working full-stack app on read", async () => {
  const co = await company(app, llm);
  const owner = (await co.req("GET", "/api/me")).json().user.id;
  const old = await prisma.goal.create({ data: {
    workspaceId: co.id, createdById: owner, text: "Build a full-stack web app", status: "done",
    tasks: { create: [{
      position: 0, agentId: co.others[0].id, title: "Booking", instructions: "Build the app.", deliverable: "Files", criteria: ["Books a room"], dependsOn: [],
      status: "done", verdict: "meets", verdictNote: "Everything works.",
      review: { status: "verified", approved: true, scope: "text", rounds: 0, fixes: [] },
    }] },
  } });
  const result = (await co.req("GET", `${urls(co)}/${old.id}`)).json().goal;
  expect(result).toMatchObject({
    deliverableSource: "inferred",
    tasks: [{ deliverableKind: "full_stack_web", verdict: "needs_eyes", review: { scope: "text" } }],
  });
  expect(result.tasks[0].verdictNote).toMatch(/not (?:been )?tested|not verified|not checked/i);
  // Reading a historical result must not rewrite the owner's stored record.
  expect(await prisma.goalTask.findFirstOrThrow({ where: { goalId: old.id } })).toMatchObject({ verdict: "meets" });
});

test("a pre-contract goal without a stored manifest still opens and runs", async () => {
  const co = await company(app, llm, "starter", { qualityChecks: true });
  const owner = (await co.req("GET", "/api/me")).json().user.id;
  const old = await prisma.goal.create({ data: {
    workspaceId: co.id, createdById: owner, text: "Design iOS and Android screens for booking", status: "awaiting_approval",
    tasks: { create: [{ position: 0, agentId: co.others[0].id, title: "Draw screens", instructions: "Use the brief.", deliverable: "Screens", criteria: ["Fits phone"], dependsOn: [] }] },
  } });
  const path = `${urls(co)}/${old.id}`;
  expect((await co.req("GET", path)).json().goal).toMatchObject({ deliverableSource: "inferred", tasks: [{ deliverableKind: "mobile_design" }] });
  llm.setScript((s) => isTask(s) ? "HTML design draft." : approval(s));
  const done = await start(co, path);
  expect(done.tasks[0]).toMatchObject({ status: "done", deliverableKind: "mobile_design", verdict: "needs_eyes" });
});
