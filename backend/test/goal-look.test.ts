import sharp from "sharp";
import { afterAll, afterEach, expect, test, vi } from "vitest";
import { prisma } from "../src/db.js";
import * as website from "../src/goals/website-review.js";
import * as site from "../src/harness/site.js";
import { bakeryDraft, bakeryRepair, mockPair } from "./fixtures/website-review.js";
import { makeApp } from "./helpers.js";
import { company, fakeLLM, fence, waitFor } from "./goal-helpers.js";

vi.setConfig({ testTimeout: 240_000 });
const llm = await fakeLLM();
const app = await makeApp();
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
afterAll(async () => {
  await llm.close();
  await app.close();
});

const fix = "Keep the order link inside the 390px phone viewport.";
type Part = { type: string; text?: string; image_url?: { url: string } };
const images = (parts: Part[]) => parts.flatMap((p) => p.image_url ? [p.image_url.url] : []);
const text = (parts: Part[]) => parts.map((p) => p.text ?? "").join("\n");

/** Always use the local fake provider. Only our authored HTML fixture ever reaches captureWebsite. */
async function build(mode: "approve" | "repair" | "reject" | "refuse" | "no-edit", goal = "Build a landing page for my bakery") {
  const co = await company(app, llm, "starter", { qualityChecks: true });
  const reviews: Part[][] = [];
  const revisions: string[] = [];
  const tasks: string[] = [];
  llm.setScript((s, u, body) => {
    if (s.includes("Turn the owner's goal into a plan")) {
      return fence({ projectName: "Bakery", tasks: [{
        agentId: co.others[0].id, title: "Build the page", instructions: "Build index.html.",
        deliverable: "index.html", criteria: ["Keep the order link in view."], dependsOn: [],
      }] });
    }
    if (s.includes("Pick the files")) return fence({ read: [] });
    if (s.includes("Review a teammate's finished task")) {
      const content = body.messages.filter((m) => m.role === "user").at(-1)!.content;
      const parts: Part[] = typeof content === "string" ? [{ type: "text", text: content }] : content;
      reviews.push(parts);
      if (mode === "refuse" && images(parts).length) return { status: 400, message: "image input is not supported" };
      if (mode === "reject" || ((mode === "repair" || mode === "no-edit") && reviews.length === 1)) {
        return fence({ approved: false, fixes: [fix] });
      }
      return fence({ approved: true, fixes: [] });
    }
    // A positive summary must never override a missing or disputed visual check.
    if (s.includes("Review each task result")) return fence({ summary: "Done.", verdicts: [{ position: 0, verdict: "meets" }] });
    if (s.includes("Nova assigned you a task")) {
      tasks.push(s);
      if (u.startsWith("TOOL RESULT")) return revisions.length ? "Updated the order link." : "Built the page.";
      if (u.startsWith("NOVA'S REVIEW")) {
        revisions.push(u);
        if (mode === "no-edit") return "Fixed it.";
      }
      return fence({ tool: "write_file", args: { path: "index.html", content: revisions.length ? bakeryRepair : bakeryDraft } });
    }
    return "ok";
  });
  const base = `/api/workspaces/${co.id}/goals`;
  const gid = (await co.req("POST", base, { text: goal, newProject: true })).json().id as string;
  const get = async () => (await co.req("GET", `${base}/${gid}`)).json().goal;
  expect(await waitFor(get, (g) => g.status !== "planning")).toMatchObject({ status: "awaiting_approval" });
  expect((await co.req("POST", `${base}/${gid}/start`)).statusCode).toBe(200);
  const done = await waitFor(get, (g) => g.status === "done" || g.status === "failed");
  expect(done.status).toBe("done");
  return { reviews, revisions, tasks, task: done.tasks[0] };
}

test("the reviewer gets labeled phone and desktop captures of the draft, then the revised file", async () => {
  vi.stubEnv("FRONTEND_URL", "https://app.example");
  const publicReader = vi.spyOn(site, "pageScreenshot").mockRejectedValue(new Error("No public preview"));
  const capture = vi.spyOn(website, "captureWebsite").mockImplementation(async (files) => mockPair(files.some((f) => f.content === bakeryRepair)));
  const { reviews, task, revisions } = await build("repair");
  expect(publicReader).not.toHaveBeenCalled();
  expect(capture.mock.calls.map(([files]) => files.find((f) => f.path === "index.html")?.content)).toEqual([bakeryDraft, bakeryRepair]);
  expect(revisions).toHaveLength(1);
  expect(revisions[0]).toContain(fix);
  expect(reviews).toHaveLength(2);
  for (const parts of reviews) {
    const indices = parts.flatMap((p, i) => p.image_url ? [i] : []);
    expect(indices).toHaveLength(2);
    expect(parts[indices[0] - 1].text).toContain("Phone · 390×844");
    expect(parts[indices[1] - 1].text).toContain("Desktop · 1440×900");
    expect(text(parts)).toContain("LOOK CHECK");
  }
  expect(text(reviews[1])).toContain("min(310px, 100%)");
  expect(text(reviews[1])).not.toContain("width: 470px");
  expect(new Set(reviews.flatMap(images)).size).toBe(4);
  expect(task).toMatchObject({
    verdict: "meets", result: "Updated the order link.",
    review: { rounds: 1, status: "verified", scope: "text_and_viewports", approved: true, fixes: [[fix]] },
  });
});

test("a second rejection stops after one website repair, while preserving both requests", async () => {
  vi.spyOn(website, "captureWebsite").mockResolvedValueOnce(await mockPair()).mockResolvedValue(await mockPair(true));
  const { task, revisions, reviews } = await build("reject");
  expect(revisions).toHaveLength(1);
  expect(reviews).toHaveLength(2);
  expect(task).toMatchObject({ verdict: "needs_eyes", review: { status: "needs_changes", rounds: 1, approved: false, fixes: [[fix], [fix]] } });
});

test.each([false, true])("capture loss cannot be approved, including after repair (%s)", async (afterRepair) => {
  const capture = vi.spyOn(website, "captureWebsite").mockResolvedValue({ status: "unavailable", reason: "browser unavailable" });
  if (afterRepair) capture.mockResolvedValueOnce(await mockPair());
  const { task } = await build(afterRepair ? "repair" : "approve");
  expect(capture).toHaveBeenCalledTimes(afterRepair ? 2 : 1);
  expect(task).toMatchObject({
    status: "done", verdict: "needs_eyes",
    review: { status: "unverified", approved: false, reason: "capture_unavailable", rounds: afterRepair ? 1 : 0, fixes: afterRepair ? [[fix]] : [] },
  });
});

test("a text-only fallback cannot approve a website", async () => {
  vi.spyOn(website, "captureWebsite").mockImplementation(() => mockPair());
  const { task, reviews } = await build("refuse");
  expect(reviews.map((r) => images(r).length)).toEqual([2, 0]);
  expect(task).toMatchObject({ verdict: "needs_eyes", review: { status: "unverified", approved: false, reason: "vision_unavailable" } });
});

test("unchanged HTML cannot pass even when the second capture has different pixels", async () => {
  vi.spyOn(website, "captureWebsite").mockResolvedValueOnce(await mockPair()).mockResolvedValue(await mockPair(true));
  const { task, revisions } = await build("no-edit");
  expect(revisions).toHaveLength(1);
  expect(task).toMatchObject({ verdict: "needs_eyes", review: { approved: false, status: "unverified", reason: "capture_unchanged" } });
});

test("a write with unchanged rendered pixels cannot turn a rejected pair into a pass", async () => {
  const capture = vi.spyOn(website, "captureWebsite").mockResolvedValue(await mockPair());
  const { task } = await build("repair");
  expect(capture).toHaveBeenCalledTimes(2);
  expect(task).toMatchObject({ verdict: "needs_eyes", review: { approved: false, status: "unverified", reason: "capture_unchanged", rounds: 1 } });
});

test("the cinematic guide still reaches only cinematic work and its review", async () => {
  vi.spyOn(website, "captureWebsite").mockImplementation(() => mockPair());
  const film = await build("approve", "Build a cinematic landing page for my film studio");
  expect(film.tasks[0]).toContain("CINEMATIC GUIDE");
  expect(text(film.reviews[0])).toContain("CINEMATIC GUIDE");
  const plain = await build("approve");
  expect(plain.tasks[0]).not.toContain("CINEMATIC GUIDE");
  expect(text(plain.reviews[0])).not.toContain("CINEMATIC GUIDE");
});

// A CSS suggestion must be rendered against the saved HTML without publishing the suggestion.
test.runIf(process.env.BAKERY_BROWSER_TEST === "1")("the real renderer overlays a proposed stylesheet and refuses stale revisions", async () => {
  const co = await company(app, llm);
  const base = `/api/workspaces/${co.id}/projects`;
  const id = (await co.req("POST", base, { name: "Bakery" })).json().id as string;
  const page = bakeryDraft.replace("</head>", '<link rel="stylesheet" href="./menu.css"></head>');
  for (const [path, content] of [["index.html", page], ["menu.css", "a { width: 470px }"]]) {
    expect((await co.req("PUT", `${base}/${id}/files`, { path, content, baseRevision: 0 })).statusCode).toBe(200);
  }
  const project = await prisma.project.findUniqueOrThrow({ where: { id } });
  const edit = { path: "menu.css", content: "a { width: min(310px, 100%) }", revision: 1 };
  const signal = AbortSignal.timeout(30_000);
  const result = await website.captureWebsite([edit], signal, project);
  expect(result.status === "captured" && result.shots.map((s) => s.overflowPx)).toEqual([0, 0]);
  expect((await website.captureWebsite([{ ...edit, revision: 0 }], signal, project)).status).toBe("unavailable");
  const saved = await prisma.projectEntry.findFirstOrThrow({ where: { projectId: id, path: "menu.css" } });
  expect(saved.revision).toBe(1);
});

// Opt in only where the local Chrome renderer is installed. Check actual pixels in the
// fake provider's requests, not just call counts: a stale or swapped capture must fail.
test.runIf(process.env.BAKERY_BROWSER_TEST === "1")("the real renderer shows the corrected order link at both sizes", async () => {
  // Even when the reviewer approves the first draft, measured overflow must force one repair.
  const { task, reviews, revisions } = await build("approve");
  expect(task.review).toMatchObject({ status: "verified", scope: "text_and_viewports", approved: true, rounds: 1 });
  expect(revisions).toHaveLength(1);
  expect(text(reviews[0])).toContain("108");
  expect(reviews).toHaveLength(2);
  for (const [round, parts] of reviews.entries()) {
    const urls = images(parts);
    expect(urls).toHaveLength(2);
    for (const [index, url] of urls.entries()) {
      expect(url.startsWith("data:image/png;base64,")).toBe(true);
      const bytes = Buffer.from(url.split(",")[1], "base64");
      const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      expect([info.width, info.height]).toEqual(index === 0 ? [390, 844] : [1440, 900]);
      // The CTA is the only green region. It starts at x=28 and shrinks from 470px to 310px.
      let right = -1;
      for (let i = 0; i < data.length; i += info.channels) {
        if (data[i] === 21 && data[i + 1] === 72 && data[i + 2] === 53) right = Math.max(right, (i / info.channels) % info.width);
      }
      expect(right).toBe(round === 0 ? Math.min(info.width - 1, 497) : 337);
    }
  }
});
