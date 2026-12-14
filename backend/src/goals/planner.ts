import { z } from "zod";
import { prisma } from "../db.js";
import { CallError, completeJson, readiness } from "./llm.js";
import { goalContext, loadHead, stepLog } from "./load.js";
import { normalizeAssignees, Plan, planProblems } from "./plan.js";
import { planInstructions, planPrompt, previousGoal } from "./prompts.js";
import { controllerFor, release } from "./runner.js";
import { inferDeliverableKinds, mobilePage, readManifest, resolveManifest, taskRows } from "./deliverables.js";
import { isVideoWork } from "./video.js";
import { projectTools, webTools } from "../harness/tools.js";
import { loadSearchKey } from "../harness/web.js";
import { formatDesignBrief, ownerReferences, permitsUploadPreviews, referenceSummary, supportsReferenceImages } from "./design.js";
import { designImages } from "./design-images.js";

/** Asks Nova for a plan; stores tasks and waits for approval, unless the goal was cancelled meanwhile. */
export async function planGoal(goalId: string, referenceText?: string, referenceConnectionId?: string | null): Promise<void> {
  const ctl = controllerFor(goalId);
  try {
    // Loaded inside the try so a database error fails the goal instead of escaping.
    const goal = await prisma.goal.findUniqueOrThrow({ where: { id: goalId }, include: { workspace: true, project: true } });
    const nova = await loadHead(goal.workspaceId);
    if (!nova) throw new CallError("unassigned", "Your company has no head agent");
    const roster = await prisma.agent.findMany({ where: { workspaceId: goal.workspaceId, kind: "ai", status: "active" }, include: { department: true, connection: true }, orderBy: { createdAt: "asc" } });
    const ids = new Set(roster.map((r) => r.id));
    const ctx = await goalContext(goal.project);
    const schema = z.preprocess(
      (raw) => normalizeAssignees(raw, roster),
      Plan.superRefine((plan, c) => {
        for (const message of planProblems(plan, ids)) c.addIssue({ code: "custom", message });
        const manifest = resolveManifest(goal.text, plan);
        if (typeof manifest === "string") c.addIssue({ code: "custom", message: manifest });
        if (goal.newProject && !plan.projectName) c.addIssue({ code: "custom", message: "projectName is required: this goal builds a new project" });
      }),
    );
    const entries = roster.map((a) => ({ id: a.id, name: a.name, role: a.role, workingStyle: a.workingStyle, department: a.department?.name ?? null, ready: readiness(a) === null }));
    const parent = goal.parentGoalId && !goal.newProject
      ? await prisma.goal.findUnique({ where: { id: goal.parentGoalId }, include: { tasks: { orderBy: { position: "asc" }, include: { agent: { select: { name: true } } } } } })
      : null;
    const continuing = parent && parent.projectId === goal.projectId;
    const previous = continuing ? previousGoal({ text: parent.text, summary: parent.summary, tasks: parent.tasks.map((t) => ({ title: t.title, agentName: t.agent.name, result: t.result })) }) : null;
    const kinds = inferDeliverableKinds(goal.text);
    const priorMobile = continuing && (readManifest(parent.tasks)?.deliverables.some((d) => d.kind === "mobile_design") ?? inferDeliverableKinds(parent.text).includes("mobile_design"));
    const changes = !goal.newProject && !!goal.projectId && (/^Mobile app design changes:/i.test(goal.text) || (!mobilePage(goal.text) && priorMobile));
    const mobile = kinds.length === 1 && kinds[0] === "mobile_design" ? (changes ? "changes" : "design") : false;
    // Planning may read a few files first, each a slow model call.
    const signal = AbortSignal.any([ctl.signal, AbortSignal.timeout(15 * 60_000)]);
    // Never promote an assistant image, another member's uploads or a previous
    // goal's media into this request. A replan without provenance stays text-only.
    const files = await prisma.attachment.findMany({
      where: { goalId, workspaceId: goal.workspaceId, userId: goal.createdById, taskId: null, goalMessageId: null,
        OR: [{ messageId: null }, { message: { role: "user", userId: goal.createdById, workspaceId: goal.workspaceId } }] },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    // Videos are saved to public/, where the team's video code finds them.
    const attached = files.map((a) => `${a.kind === "video" ? "public" : "attachments"}/${a.name} (${a.kind}, ${Math.max(1, Math.round(a.size / 1024))} KB${a.pages ? `, ${a.pages} pages` : ""}${a.kind === "image" || a.kind === "video" ? "" : a.scanned ? ", scanned" : ", text inside"})`).join("\n") || null;
    const video = isVideoWork(goal.text, { attachments: files.map((a) => a.name), projectPaths: (ctx.entries ?? []).map((e) => e.path) });
    // A saved image key means tasks get generate_image, so images are planned as made images, not drawn files.
    const canMakeImages = (await prisma.imageKey.count({ where: { workspaceId: goal.workspaceId } })) > 0;
    const visual = kinds.length > 0 && !video;
    const references = ownerReferences(referenceText ?? "");
    // A deferred Home request must not send the images to a replacement connection.
    const authorized = !!referenceText && permitsUploadPreviews(referenceText) && !!referenceConnectionId && referenceConnectionId === nova.connection?.id;
    const { parts, evidence } = await designImages(visual ? files : [], authorized && supportsReferenceImages(nova), references.uploads);
    // Files and images are untrusted. A visual plan has no free-form URL tools,
    // and an image-bearing planning turn has no tool loop to replay its media.
    const planTools = [...(goal.project && !parts.length ? projectTools(goal.project, { write: null, read: new Map(), allowImage: visual ? () => false : undefined }) : []),
      ...(visual ? [] : webTools(await loadSearchKey(goal.workspaceId)))];
    const scope = visual ? "\n\nOWNER REFERENCE ROLES\n" +
      (references.sites.length ? referenceSummary(references) : "No owner-directed website references.") +
      (evidence ? `\nOwner uploads: ${references.uploads}. Only use image previews actually visible in this turn. Never infer details from absent images or filenames.` : "") : "";
    // Only validated host names, roles and counts belong with instructions.
    // The proposed goal, file names, editable brief and pixels remain user data.
    const prompt = planPrompt(goal.text, entries, ctx, previous, attached);
    const { value, calls } = await completeJson(nova, planInstructions(goal.workspace.name, goal.newProject, canMakeImages, mobile, video, kinds) + scope,
      parts.length ? [{ type: "text", text: prompt }, ...parts] : prompt, schema, signal,
      stepLog(goal.workspaceId, goalId, null, "plan"), { tools: planTools, limit: 4, singleUseImages: parts.length > 0 });
    if (evidence) references.images = calls.some((c) => c.visionFallback)
      ? { ...evidence, sent: 0, status: "unavailable" } : evidence;
    const manifest = resolveManifest(goal.text, value);
    if (typeof manifest === "string") throw new CallError("bad_output", manifest);
    if (manifest && visual) manifest.references = references;
    const brief = value.designBrief ? formatDesignBrief(value.designBrief, references)
      : value.brief && value.brief.trim().length >= 20 ? value.brief : null;
    const inputTokens = calls.reduce((n, c) => n + (c.inputTokens ?? 0), 0);
    const outputTokens = calls.reduce((n, c) => n + (c.outputTokens ?? 0), 0);
    await prisma.$transaction(async (tx) => {
      const r = await tx.goal.updateMany({ where: { id: goalId, status: "planning" }, data: { status: "awaiting_approval", error: null, projectName: goal.newProject ? (value.projectName ?? null) : null, brief, inputTokens: { increment: inputTokens }, outputTokens: { increment: outputTokens } } });
      if (!r.count) return;
      await tx.goalTask.createMany({ data: taskRows(goalId, value, manifest) });
    });
  } catch (e) {
    if (!(e instanceof CallError)) console.error(e);
    const message = e instanceof CallError ? e.message : "Something went wrong while planning.";
    await prisma.goal.updateMany({ where: { id: goalId, status: "planning" }, data: { status: "failed", error: `Nova couldn't make a plan: ${message}` } });
  } finally {
    release(goalId, ctl);
  }
}
