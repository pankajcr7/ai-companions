import sharp from "sharp";
import { afterAll, afterEach, expect, test, vi } from "vitest";
import { prisma } from "../src/db.js";
import { createGoal } from "../src/goals/create.js";
import * as design from "../src/goals/design.js";
import { makeApp, ORIGIN } from "./helpers.js";
import { multipart } from "./upload-helpers.js";
import { company, fakeLLM, fence, systemOf, userOf, waitFor } from "./goal-helpers.js";

const app = await makeApp();
const llm = await fakeLLM();
afterEach(() => { vi.restoreAllMocks(); });
afterAll(async () => { await llm.close(); await app.close(); });
type Co = Awaited<ReturnType<typeof company>>;
type Request = (typeof llm.requests)[number];
const isPlan = (s: string) => s.includes("Turn the owner's goal into a plan");
const isTask = (s: string) => s.includes("Nova assigned you a task");
const isReview = (s: string) => s.includes("Review a teammate's finished task");
const brief = {
  version: 1, audience: "Studio owners", action: "Book the studio", layout: "One large calendar",
  typography: "Humanist sans", color: "Ink and paper", spacing: "8px grid", responsive: "Stack under 600px",
};
const text = "Build a landing page and a full-stack web app for studio bookings. Match my attached screenshots.";
const root = (co: Co) => `/api/workspaces/${co.id}/goals`;
const proposal = (co: Co) => ({
  projectName: "Studio", designBrief: brief,
  deliverables: [{ kind: "website" }, { kind: "full_stack_web" }],
  tasks: ["Design the landing page", "Build the dashboard UI", "Write the booking API"].map((title, i) => ({
    title, agentId: co.others[i].id, instructions: "Use the brief.", deliverable: ["Homepage", "Dashboard", "Database schema"][i],
    deliverableKind: i === 0 ? "website" : "full_stack_web", criteria: ["Fits brief"], dependsOn: i ? [i - 1] : [],
  })),
});

async function upload(co: Co, red: number) {
  const image = await sharp({ create: { width: 16, height: 12, channels: 3, background: { r: red, g: 60, b: 92 } } }).png().toBuffer();
  const { payload, headers } = multipart({}, [["file", `ref-${red}.png`, image]]);
  const res = await app.inject({ method: "POST", url: `/api/workspaces/${co.id}/attachments`, payload, headers: { ...headers, cookie: co.cookie, origin: ORIGIN } });
  expect(res.statusCode).toBe(200);
  return res.json().id as string;
}

function images(r: Request) {
  type Part = { type: string; image_url?: { url: string } };
  const body = r.body as { messages?: { content: string | Part[] }[] };
  return (body?.messages ?? []).flatMap((m) => Array.isArray(m.content) ? m.content.flatMap((p) => p.image_url ? [p.image_url.url] : []) : []);
}

async function plan(co: Co, attachmentIds: string[], goalText = text) {
  const before = llm.requests.length;
  const result = await co.req("POST", root(co), { text: goalText, attachmentIds, newProject: true });
  expect(result.statusCode).toBe(201);
  const url = root(co) + "/" + result.json().id;
  const get = async () => (await co.req("GET", url)).json().goal;
  const goal = await waitFor(get, (g) => g.status !== "planning");
  expect(goal, goal.error).toMatchObject({ status: "awaiting_approval" });
  const requests = (check: (s: string) => boolean) => llm.requests.slice(before).filter((r) => check(systemOf(r)));
  return { url, goal, get, requests };
}

test("only three current owner previews reach the first planning request; an edited brief survives review by task", async () => {
  const co = await company(app, llm, "starter", { qualityChecks: true });
  vi.spyOn(design, "supportsReferenceImages").mockReturnValue(true);
  await upload(co, 19); // An unselected earlier upload must not become a reference.
  const ids = [];
  for (const red of [50, 90, 130, 170]) ids.push(await upload(co, red));
  const p = proposal(co);
  let calls = 0;
  llm.setScript((s) => {
    if (isPlan(s)) return fence(++calls === 1 ? { ...p, designBrief: { ...brief, action: "" } } : p);
    if (s.includes("Pick the files")) return fence({ read: [] });
    if (isReview(s)) return fence({ approved: true, fixes: [] });
    if (s.includes("Review each task result")) return fence({ summary: "Drafted.", verdicts: [] });
    return "A design draft.";
  });
  const g = await plan(co, ids);
  const plans = g.requests(isPlan);
  expect(plans).toHaveLength(2);
  expect(systemOf(plans[0])).toContain("designBrief");
  expect(userOf(plans[0])).toContain("OWNER IMAGE 1 · match");
  expect(userOf(plans[0])).not.toContain("ref-19.png");
  const seen = images(plans[0]);
  expect(seen).toHaveLength(3);
  const reds = await Promise.all(seen.map(async (url) => {
    const pixel = await sharp(Buffer.from(url.split(",")[1], "base64")).raw().toBuffer();
    return pixel[0];
  }));
  expect(reds).toEqual([50, 90, 130]);
  expect(images(plans[1])).toEqual([]);
  const evidence = { status: "partial", sent: 3, total: 4 };
  expect(g.goal.referenceImages).toEqual(evidence);
  expect(g.goal.brief).toMatch(/^DESIGN BRIEF v1/);
  expect(g.goal.brief).toContain("Main action: Book the studio");
  expect(g.goal.brief).toContain("Owner uploads (match; 3/4 sent to Nova)");
  const edited = g.goal.brief.replace("8px grid", "12px grid");
  const { tasks, projectName, deliverables } = p;
  expect((await co.req("PUT", g.url + "/plan", { tasks, projectName, deliverables, brief: edited })).statusCode).toBe(200);
  expect((await co.req("POST", g.url + "/start")).statusCode).toBe(200);
  const done = await waitFor(g.get, (goal) => ["done", "failed"].includes(goal.status));
  expect(done).toMatchObject({ status: "done", brief: edited, referenceImages: evidence });
  const saved = await co.req("GET", `/api/workspaces/${co.id}/projects/${done.projectId}/files?path=.company/brief.md`);
  expect(saved.json().content).toBe(edited);
  for (const stage of [isTask, isReview]) {
    const sent = g.requests(stage).map((r) => systemOf(r) + "\n" + userOf(r));
    expect(sent).toHaveLength(3);
    expect(sent[0]).toContain("DESIGN SKILL: editorial");
    expect(sent[0]).not.toContain("DESIGN SKILL: product");
    expect(sent[1]).toContain("DESIGN SKILL: product");
    expect(sent[1]).not.toContain("DESIGN SKILL: editorial");
    expect(sent[2]).not.toContain("DESIGN SKILL:");
    for (const prompt of sent) expect(prompt).toContain("12px grid");
  }
  expect(g.requests(() => true).flatMap(images)).toHaveLength(3);
}, 120_000);

test.each(["text_only", "unavailable", "sent"])("reference image status %s reflects what the planner actually received", async (status) => {
  const co = await company(app, llm);
  if (status !== "text_only") vi.spyOn(design, "supportsReferenceImages").mockReturnValue(true);
  const id = await upload(co, 70);
  let plans = 0;
  llm.setScript((s) => {
    if (!isPlan(s)) return "ok";
    if (++plans === 1 && status === "unavailable") return { status: 400, message: "Image input is not supported" };
    return fence(proposal(co));
  });
  const g = await plan(co, [id], text.replace("Match my attached screenshots.", "Use my screenshot for inspiration."));
  expect(g.goal.referenceImages).toEqual({ status, sent: status === "sent" ? 1 : 0, total: 1 });
  expect(g.goal.brief).toContain("Owner uploads (inspiration;");
  expect(g.requests(isPlan).map((r) => images(r).length)).toEqual(status === "unavailable" ? [1, 0] : status === "sent" ? [1] : [0]);
});

test("a visual task cannot use read_file to send the planner's reference pixels to a second provider", async () => {
  const co = await company(app, llm, "starter", { qualityChecks: true });
  vi.spyOn(design, "supportsReferenceImages").mockReturnValue(true);
  const path = "attachments/ref-85.png";
  const id = await upload(co, 85);
  const task = { agentId: co.others[0].id, title: "Design homepage", instructions: "Inspect the project files.", deliverable: "Website", criteria: ["Clear"], deliverableKind: "website" };
  let turns = 0;
  llm.setScript((s) => {
    if (isPlan(s)) return fence({ projectName: "Draft", designBrief: brief, deliverables: [{ kind: "website" }], tasks: [task] });
    if (s.includes("Pick the files")) return fence({ read: [] });
    if (isTask(s)) return ++turns === 1 ? fence({ tool: "read_file", args: { path } }) : "Prepared the layout.";
    if (isReview(s)) return fence({ approved: true, fixes: [] });
    if (s.includes("Review each task result")) return fence({ summary: "Draft", verdicts: [] });
    return "ok";
  });
  const g = await plan(co, [id], "Build a website using the screenshot for inspiration.");
  expect(g.goal.referenceImages).toEqual({ status: "sent", sent: 1, total: 1 });
  expect(images(g.requests(isPlan)[0])).toHaveLength(1);
  expect((await co.req("POST", g.url + "/start")).statusCode).toBe(200);
  const done = await waitFor(g.get, (x) => ["done", "failed"].includes(x.status));
  expect(done.status).toBe("done");
  expect(done.tasks[0].toolUses).toContainEqual(expect.objectContaining({ name: "read_file" }));
  expect(g.requests(isTask).length).toBeGreaterThanOrEqual(2);
  expect(userOf(g.requests(isTask)[1])).toContain("Image preview not authorized");
  expect(g.requests(isTask).flatMap(images)).toEqual([]);
  expect(g.requests(() => true).flatMap(images)).toHaveLength(1);
});

test("a visual request's explicit image opt-out wins even when Nova supports vision", async () => {
  const co = await company(app, llm);
  vi.spyOn(design, "supportsReferenceImages").mockReturnValue(true);
  llm.setScript((s) => isPlan(s) ? fence(proposal(co)) : "ok");
  const g = await plan(co, [await upload(co, 192)], text.replace("Match my attached screenshots.", "Do not send the uploaded image."));
  expect(g.goal.referenceImages).toEqual({ status: "text_only", sent: 0, total: 1 });
  expect(g.requests(isPlan).flatMap(images)).toEqual([]);
});

test("a delayed visual plan cannot send uploads to a different Nova connection", async () => {
  const co = await company(app, llm);
  vi.spyOn(design, "supportsReferenceImages").mockReturnValue(true);
  llm.setScript((s) => isPlan(s) ? fence(proposal(co)) : "ok");
  const owner = (await co.req("GET", "/api/me")).json().user.id as string;
  const attachment = await upload(co, 194);
  const before = llm.requests.length;
  const { id } = await createGoal({
    workspaceId: co.id, userId: owner, text, newProject: true, referenceText: text,
    referenceConnectionId: "previous-connection",
    beforePlan: async (goalId) => { await prisma.attachment.update({ where: { id: attachment }, data: { goalId } }); },
  });
  const get = async () => (await co.req("GET", root(co) + "/" + id)).json().goal;
  const goal = await waitFor(get, (g) => g.status !== "planning");
  expect(goal).toMatchObject({ status: "awaiting_approval", referenceImages: { status: "text_only", sent: 0, total: 1 } });
  expect(llm.requests.slice(before).flatMap(images)).toEqual([]);
});

test("a typed edit preserves the approved role, and a previously linked upload cannot be reassigned", async () => {
  const co = await company(app, llm);
  vi.spyOn(design, "supportsReferenceImages").mockReturnValue(true);
  llm.setScript((s) => isPlan(s) ? fence(proposal(co)) : "ok");
  const id = await upload(co, 110);
  const g = await plan(co, [id]);
  const updated = { ...proposal(co), brief: "An older unstructured value", designBrief: { ...brief, action: "Choose a room" } };
  expect((await co.req("PUT", g.url + "/plan", updated)).statusCode).toBe(200);
  const revised = await g.get();
  expect(revised.brief).toContain("Main action: Choose a room");
  expect(revised.brief).toContain("Owner uploads (match; 1/1 sent to Nova)");
  expect(revised.referenceImages).toEqual({ status: "sent", sent: 1, total: 1 });
  expect((await co.req("POST", g.url + "/cancel")).statusCode).toBe(200);
  expect((await co.req("POST", root(co), { text, attachmentIds: [id], newProject: true })).statusCode).toBe(404);
  expect(g.requests(isPlan)).toHaveLength(1);
});

test("an unrelated writing request never opts uploaded pixels into visual planning", async () => {
  const co = await company(app, llm);
  vi.spyOn(design, "supportsReferenceImages").mockReturnValue(true);
  const task = { agentId: co.others[0].id, title: "Write a welcome note", instructions: "Be brief.", deliverable: "Copy", criteria: ["Short"] };
  llm.setScript((s) => isPlan(s) ? fence({ projectName: "Notes", tasks: [task] }) : "ok");
  const g = await plan(co, [await upload(co, 180)], "Write a welcome note for studio visitors");
  expect(g.requests(isPlan).flatMap(images)).toEqual([]);
  expect(g.goal.referenceImages).toBeUndefined();
});

test("unrelated links in the owner's home chat are not appended as team design references", async () => {
  const co = await company(app, llm);
  llm.setScript((s) => {
    if (isPlan(s)) return fence(proposal(co));
    if (s.includes("When the owner asks for work to be done")) return "Planning.\n" + fence({ suggest: { goal: "Build a landing page and a full-stack web app", newProject: true } });
    return "ok";
  });
  const rootPath = `/api/workspaces/${co.id}/conversations`;
  const cid = (await co.req("POST", rootPath)).json().id;
  const base = rootPath + "/" + cid;
  await co.req("POST", base + "/messages", { message: "Build a landing page and a full-stack web app. Documentation: https://manual.example/", project: { kind: "none" } });
  const gid = (await co.req("GET", base)).json().messages.at(-1).goalId;
  expect(gid).toBeTruthy();
  const result = await waitFor(async () => (await co.req("GET", root(co) + "/" + gid)).json().goal, (g) => g.status !== "planning");
  expect(result.status).toBe("awaiting_approval");
  expect(result.text).not.toContain("manual.example");
  expect(result.brief).not.toContain("manual.example");
});

test("a foreign attachment is rejected before the planner is contacted", async () => {
  const co = await company(app, llm);
  const other = await company(app, llm);
  const id = await upload(other, 213);
  vi.spyOn(design, "supportsReferenceImages").mockReturnValue(true);
  const before = llm.requests.length;
  expect((await co.req("POST", root(co), { text, attachmentIds: [id], newProject: true })).statusCode).toBe(404);
  expect(llm.requests.slice(before).filter((r) => isPlan(systemOf(r)))).toEqual([]);
});
