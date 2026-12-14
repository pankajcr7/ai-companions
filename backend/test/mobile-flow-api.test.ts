import { afterAll, expect, test, vi } from "vitest";
import * as source from "../src/files/source.js";
import * as website from "../src/goals/website-review.js";
import { company, fakeLLM, fence, systemOf, userOf, waitFor } from "./goal-helpers.js";
import { client, makeApp, signUp } from "./helpers.js";

const app = await makeApp();
afterAll(async () => { await app.close(); });

const manifest = "design/flow.json";
const steps = [
  { screen: "screens/01-browse.html", action: "View details" },
  { screen: "screens/02-detail.html", action: "Save" },
  { screen: "screens/03-saved.html" },
];
const flow = JSON.stringify({ version: 1, steps });
const doc = (body: string) => `<!doctype html><html><head><title>Trail club</title><style>body{padding:32px}</style></head><body>${body}</body></html>`;

async function project() {
  const { cookie } = await signUp(app);
  const req = client(app, cookie);
  const wid = (await req("POST", "/api/workspaces", { name: "Trail club", template: "starter" })).json().id;
  const root = `/api/workspaces/${wid}/projects`;
  const pid = (await req("POST", root, { name: "Saved walks" })).json().id;
  const base = `${root}/${pid}`;
  const url = `${base}/mobile-flow`;
  async function put(path: string, content: string, baseRevision = 0) {
    const result = await req("PUT", `${base}/files`, { path, content, baseRevision });
    expect(result.statusCode).toBe(200);
  }
  async function read() {
    const result = await req("GET", url);
    expect(result.statusCode).toBe(200);
    return result.json();
  }
  return { url, put, read };
}

test("a mobile plan can save a guided path, but a text-only approval never verifies a native app", async () => {
  const llm = await fakeLLM();
  const capture = vi.spyOn(website, "captureWebsite").mockResolvedValue({ status: "unavailable", reason: "Unexpected website review" });
  try {
    const co = await company(app, llm, "starter", { qualityChecks: true });
    const plan = ["Plan the trail", "Draw the trail"].map((title, i) => ({
      title, agentId: co.others[i].id, instructions: "Use the brief.", deliverableKind: "mobile_design",
      deliverable: i ? "The three HTML screens" : manifest, dependsOn: i ? [0] : [], criteria: ["Show the saved walk"],
    }));
    llm.setScript((s, u) => {
      if (s.includes("Turn the owner's goal into a plan")) return fence({ projectName: "Trail", deliverables: [{ kind: "mobile_design" }], tasks: plan });
      if (s.includes("Pick the files")) return fence({ read: [manifest] });
      if (s.includes("Nova assigned you a task")) {
        const edits = u.includes("YOUR TASK:\nPlan the trail")
          ? [{ path: manifest, content: flow }]
          : steps.map(({ screen }, i) => ({ path: screen, content: doc(`<h1>${["Browse trails", "Lake walk", "Lake walk saved"][i]}</h1>`) }));
        return "Prepared the design.\n" + fence({ edits });
      }
      if (s.includes("Review a teammate's finished task")) return fence({ approved: true, fixes: [] });
      if (s.includes("Review each task result")) return fence({ summary: "Trail prototype.", verdicts: plan.map((_, position) => ({ position, verdict: "meets" })) });
      return "ok";
    });
    const root = `/api/workspaces/${co.id}`;
    const result = await co.req("POST", `${root}/goals`, { text: "Design a mobile app: save a walk", newProject: true });
    const base = `${root}/goals/${result.json().id}`;
    const get = async () => (await co.req("GET", base)).json().goal;
    expect(await waitFor(get, (g) => g.status !== "planning")).toMatchObject({ status: "awaiting_approval" });
    expect((await co.req("POST", `${base}/start`)).statusCode).toBe(200);
    const done = await waitFor(get, (g) => ["done", "failed"].includes(g.status));
    expect(done.status).toBe("done");
    expect(done.tasks).toHaveLength(2);
    for (const task of done.tasks) {
      expect(task).toMatchObject({ status: "done", verdict: "needs_eyes", review: { scope: "text" } });
      expect(task.verdictNote).toMatch(/HTML|not tested/i);
    }
    expect(capture).not.toHaveBeenCalled();
    const screenTask = llm.requests.find((r) => userOf(r).includes("YOUR TASK:\nDraw the trail"));
    expect(screenTask).toBeDefined();
    expect(userOf(screenTask!)).toContain("View details");
    expect(systemOf(screenTask!)).toMatch(/do not.*claim native/i);
    const response = (await co.req("GET", `${root}/projects/${done.projectId}/mobile-flow`)).json();
    expect(response).toMatchObject({ status: "ready", scope: "structure_only", steps });
    expect(response.steps[2].html).toContain("Lake walk saved");
  } finally {
    capture.mockRestore();
    await llm.close();
  }
}, 120_000);

test("an existing gallery needs no manifest; a valid flow returns only the chosen screen revisions in order", async () => {
  const p = await project();
  await p.put(steps[2].screen, doc("<h1>Saved</h1>"));
  await p.put(steps[0].screen, doc("<h1>Browse</h1>"));
  await p.put(steps[1].screen, doc("<h1>Detailed route</h1>"));
  await p.put("screens/04-extra.html", doc("<h1>Unlisted draft</h1>"));
  expect(await p.read()).toMatchObject({ status: "missing" });
  await p.put(manifest, flow);
  const output = await p.read();
  expect(output).toMatchObject({ status: "ready", scope: "structure_only", version: 1, manifestRevision: 1, steps });
  for (const [i, name] of ["Browse", "Detailed route", "Saved"].entries()) {
    expect(output.steps[i].html).toContain(name);
    expect(output.steps[i].html).toContain("Content-Security-Policy");
    expect(output.steps[i].revision).toBe(1);
  }
  expect(JSON.stringify(output)).not.toContain("Unlisted draft");
  await p.put(steps[1].screen, doc("<h1>Revised route</h1>"), 1);
  const revised = await p.read();
  expect(revised.steps[1]).toMatchObject({ revision: 2 });
  expect(revised.steps[1].html).toContain("Revised route");
  expect(revised.steps[1].html).not.toContain("Detailed route");
  const stranger = await signUp(app);
  expect((await client(app, stranger.cookie)("GET", p.url)).statusCode).toBe(404);
});

test("a broken manifest or missing final screen returns no partial prototype", async () => {
  const p = await project();
  await p.put(steps[0].screen, doc("First draft"));
  await p.put(steps[1].screen, doc("Second draft"));
  for (const [revision, content] of ["{", JSON.stringify({ version: 1, steps: [steps[0], steps[0], steps[2]] }), flow].entries()) {
    await p.put(manifest, content, revision);
    const result = await p.read();
    expect(result).toMatchObject({ status: "invalid", reason: expect.any(String) });
    expect(result).not.toHaveProperty("steps");
    expect(JSON.stringify(result)).not.toContain("First draft");
  }
});

test("changing a screen during the read fails closed instead of returning a mixed revision", async () => {
  const p = await project();
  await p.put(manifest, flow);
  for (const { screen } of steps) await p.put(screen, doc("<p>Current draft</p>"));
  const list = source.listEntries;
  let reads = 0;
  const revisions = vi.spyOn(source, "listEntries").mockImplementation(async (project) => {
    const entries = await list(project);
    if (++reads === 1) return entries;
    return entries.map((entry) => entry.path === steps[1].screen ? { ...entry, revision: entry.revision + 1 } : entry);
  });
  try {
    const result = await p.read();
    expect(reads).toBeGreaterThanOrEqual(2);
    expect(result).toMatchObject({ status: "unavailable", reason: expect.any(String) });
    expect(result).not.toHaveProperty("steps");
  } finally {
    revisions.mockRestore();
  }
});

test("only complete offline screen documents may enter the guided player", async () => {
  const p = await project();
  await p.put(manifest, flow);
  await p.put(steps[0].screen, doc("Browse"));
  await p.put(steps[2].screen, doc("Saved"));
  const rejected = [
    "Just a note, not a screen.",
    "<body>Orphan content</body><html></html>",
    doc("   "),
    doc("Details").replace("</head>", '<style>@import "theme.css";</style></head>'),
    doc("Details").replace("</head>", '<style>body{background:url(trail.jpg)}</style></head>'),
    doc("Details").replace("</head>", '<meta http-equiv="refresh" content="30"></head>'),
    doc("x".repeat(128 * 1024)),
    doc('<a href="https://example.test/">Read more</a>'),
    doc('<img src="photo.jpg" alt="Trail">'),
    doc('<p>Details</p><script type="application/json">{}</script>'),
  ];
  for (const [revision, html] of rejected.entries()) {
    await p.put(steps[1].screen, html, revision);
    const result = await p.read();
    expect(result, `document ${revision}`).toMatchObject({ status: "invalid", reason: expect.any(String) });
    expect(result).not.toHaveProperty("steps");
  }
  await p.put(steps[1].screen, doc("<p>Local details only</p>"), rejected.length);
  expect(await p.read()).toMatchObject({ status: "ready", scope: "structure_only" });
});
