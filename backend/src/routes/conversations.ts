import { isVideoWork, VIDEO_GUIDE } from "../goals/video.js";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { streamReply, watchClient } from "../chat-stream.js";
import { trimTurns } from "../companion.js";
import { prisma } from "../db.js";
import type { Attachment, ChatEdit, ChatMessage } from "../generated/prisma/client.js";
import { historyTurns } from "../attachments/parts.js";
import { attachmentDTO, linkGoalAttachments, madeImages, ownAttachments } from "../attachments/service.js";
import { imageTool, loadImageKeys } from "../harness/images.js";
import { loadProject } from "../files/service.js";
import { siteReferences } from "../goals/design.js";
import { attachmentTools, projectTools, webTools } from "../harness/tools.js";
import { loadSearchKey } from "../harness/web.js";
import { chatEditDTO, chatWriter, saveChatEdits } from "./chat-edits.js";
import { createGoal } from "../goals/create.js";
import { inferDeliverableKinds, type Kind } from "../goals/deliverables.js";
import { readiness } from "../goals/llm.js";
import { loadHead, loadRoster } from "../goals/load.js";
import { conversationGoalsContext, headInstructions } from "../goals/prompts.js";
import { DESIGN_GUIDE, isVisual } from "../goals/quality.js";
import { parseSuggestion } from "../goals/suggest.js";
import { HttpError, perUser, requireMember } from "../http.js";
import type { ChatTurn } from "../providers/types.js";
import { WsParams } from "./workspaces.js";

const ConvParams = WsParams.extend({ cid: z.string().min(1).max(64) });
const Project = z.discriminatedUnion("kind", [z.object({ kind: z.literal("none") }), z.object({ kind: z.literal("existing"), id: z.string().min(1).max(64) }), z.object({ kind: z.literal("new") })]);
const Send = z.object({ message: z.string().trim().min(1).max(8000), project: Project.default({ kind: "none" }), attachmentIds: z.array(z.string().max(64)).max(10).default([]) });

const dto = (m: ChatMessage & { edits?: ChatEdit[]; attachments?: Attachment[] }) => ({
  id: m.id,
  role: m.role,
  content: m.content,
  status: m.status,
  model: m.model,
  inputTokens: m.inputTokens,
  outputTokens: m.outputTokens,
  errorCode: m.errorCode,
  errorMessage: m.errorMessage,
  createdAt: m.createdAt,
  toolUses: m.toolUses,
  edits: (m.edits ?? []).map(chatEditDTO),
  attachments: (m.attachments ?? []).map(attachmentDTO),
  visionFallback: m.visionFallback,
  goalId: m.goalId,
  planBlocked: m.planBlocked,
});

const titleFrom = (text: string) => (text.length > 60 ? `${text.slice(0, 57)}...` : text);

const outputNames: Record<Kind, string> = { website: "website", mobile_design: "mobile app design", full_stack_web: "full-stack web app" };

/** A short suggestion can drop an output or a reference. Carry the kinds, not the private chat transcript, into the shared goal. */
function withReferences(goal: string, ownerMessage: string, edited = false): string {
  const wanted = inferDeliverableKinds(ownerMessage);
  const suggested = inferDeliverableKinds(goal);
  if (!edited && wanted.length > 1 && wanted.some((kind) => !suggested.includes(kind))) {
    goal = `Separate outputs: ${wanted.map((kind) => outputNames[kind]).join(" and ")}.\n\n${goal}`;
  }
  const urls = edited ? [] : siteReferences(ownerMessage).map((r) => r.url).filter((u) => !goal.includes(u));
  return urls.length ? `${goal}\n\nReference sites from the owner: ${urls.join(" ")}` : goal;
}

async function loadConversation(workspaceId: string, userId: string, cid: string) {
  const c = await prisma.conversation.findFirst({ where: { id: cid, workspaceId, userId } });
  if (!c) throw new HttpError(404, "not_found", "Conversation not found");
  return c;
}

export async function conversationRoutes(app: FastifyInstance) {
  app.get("/api/workspaces/:id/conversations", async (req) => {
    const { id } = WsParams.parse(req.params);
    const { user } = await requireMember(req, id);
    const rows = await prisma.conversation.findMany({ where: { workspaceId: id, userId: user.id }, orderBy: { updatedAt: "desc" }, take: 100 });
    return { conversations: rows.map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt })) };
  });

  app.post("/api/workspaces/:id/conversations", async (req, reply) => {
    const { id } = WsParams.parse(req.params);
    const { user } = await requireMember(req, id, "member");
    const c = await prisma.conversation.create({ data: { workspaceId: id, userId: user.id } });
    return reply.code(201).send({ id: c.id });
  });

  app.patch("/api/workspaces/:id/conversations/:cid", async (req) => {
    const { id, cid } = ConvParams.parse(req.params);
    const { user } = await requireMember(req, id);
    await loadConversation(id, user.id, cid);
    const { title } = z.object({ title: z.string().trim().min(1).max(60) }).parse(req.body);
    await prisma.conversation.update({ where: { id: cid }, data: { title } });
    return { ok: true };
  });

  app.delete("/api/workspaces/:id/conversations/:cid", async (req, reply) => {
    const { id, cid } = ConvParams.parse(req.params);
    const { user } = await requireMember(req, id);
    await loadConversation(id, user.id, cid);
    await prisma.conversation.delete({ where: { id: cid } });
    return reply.code(204).send();
  });

  app.get("/api/workspaces/:id/conversations/:cid", async (req) => {
    const { id, cid } = ConvParams.parse(req.params);
    const { user } = await requireMember(req, id);
    const c = await loadConversation(id, user.id, cid);
    const rows = await prisma.chatMessage.findMany({ where: { conversationId: cid }, orderBy: { createdAt: "desc" }, take: 200, include: { edits: { orderBy: { createdAt: "asc" } }, attachments: { orderBy: { createdAt: "asc" } } } });
    return { conversation: { id: c.id, title: c.title }, messages: rows.reverse().map(dto) };
  });

  // A work request that couldn't be planned when it was asked (the team was busy) is planned from its message later.
  app.post("/api/workspaces/:id/conversations/:cid/messages/:mid/plan", async (req) => {
    const { id, cid, mid } = ConvParams.extend({ mid: z.string().min(1).max(64) }).parse(req.params);
    const { user } = await requireMember(req, id, "member");
    await loadConversation(id, user.id, cid);
    const msg = await prisma.chatMessage.findFirst({ where: { id: mid, conversationId: cid, role: "assistant" } });
    const suggestion = msg ? parseSuggestion(msg.content) : null;
    if (!msg || !suggestion?.goal) throw new HttpError(404, "not_found", "Message not found");
    if (msg.goalId) throw new HttpError(409, "planned", "This request already has a plan.");
    // The owner may have edited the request on the card before planning it.
    const { text } = z.object({ text: z.string().trim().min(1).max(4000).optional() }).parse(req.body ?? {});
    const latest = await prisma.chatMessage.findFirst({ where: { conversationId: cid, goalId: { not: null } }, orderBy: { createdAt: "desc" }, select: { goalId: true } });
    // The owner's message just before Nova's reply carries the files for this request.
    const request = await prisma.chatMessage.findFirst({ where: { conversationId: cid, role: "user", createdAt: { lte: msg.createdAt } }, orderBy: { createdAt: "desc" }, select: { id: true, content: true } });
    const goalText = withReferences(text ?? suggestion.goal, request?.content ?? "", text !== undefined && text !== suggestion.goal);
    const referenceText = text !== undefined && text !== suggestion.goal ? text : request?.content ?? "";
    const goal = await createGoal({ workspaceId: id, userId: user.id, text: goalText, referenceText, referenceConnectionId: msg.connectionId, newProject: suggestion.newProject, parentGoalId: latest?.goalId ?? null, projectId: latest ? undefined : null, log: (e) => req.log.error(e), beforePlan: request ? (goalId) => linkGoalAttachments(goalId, request.id, cid, referenceText) : undefined });
    // Conditional, so two clicks can't link two goals to one message.
    const linked = await prisma.chatMessage.updateMany({ where: { id: mid, goalId: null }, data: { goalId: goal.id, planBlocked: null } });
    if (!linked.count) throw new HttpError(409, "planned", "This request already has a plan.");
    return { goalId: goal.id };
  });

  app.post("/api/workspaces/:id/conversations/:cid/messages", { config: { rateLimit: { max: 20, timeWindow: "1 minute", keyGenerator: perUser } } }, async (req, reply) => {
    const watch = watchClient(reply);
    const { id, cid } = ConvParams.parse(req.params);
    const { user } = await requireMember(req, id, "member");
    const { message, project, attachmentIds } = Send.parse(req.body);
    const conv = await loadConversation(id, user.id, cid);
    const nova = await loadHead(id);
    const problem = nova ? readiness(nova) : "Your company has no head agent";
    if (problem || !nova?.connection || !nova.model) throw new HttpError(409, "unassigned", `${problem}. Choose a model on the companion's Customize form.`);
    const conn = nova.connection;
    const model = nova.model;
    // Companions can look through the project chosen in the "Working on" chip; their file changes become suggestions.
    const projectRow = project.kind === "existing" ? await loadProject(id, project.id, user.id) : null;
    const writer = chatWriter();
    const tools = [...(projectRow ? projectTools(projectRow, { write: writer.write, read: new Map() }) : []), ...webTools(await loadSearchKey(id))];
    const withFiles = () => [...tools, ...(chatFiles.length ? attachmentTools(chatFiles) : []), ...(image ? [image] : [])];

    const atts = await ownAttachments(id, user.id, attachmentIds);
    const history = await prisma.chatMessage.findMany({ where: { conversationId: cid, status: "complete" }, orderBy: { createdAt: "desc" }, take: 20, include: { attachments: { orderBy: { createdAt: "asc" } } } });
    const userMsg = await prisma.chatMessage.create({ data: { workspaceId: id, agentId: nova.id, userId: user.id, conversationId: cid, role: "user", content: message } });
    if (atts.length) await prisma.attachment.updateMany({ where: { id: { in: atts.map((a) => a.id) } }, data: { messageId: userMsg.id } });
    await prisma.conversation.update({ where: { id: cid }, data: conv.title === "New chat" ? { title: titleFrom(message) } : { updatedAt: new Date() } });
    const turns = trimTurns(await historyTurns([...history.reverse(), { role: "user" as const, content: message, attachments: atts }], conn.kind), 24_000);
    const chatFiles = await prisma.attachment.findMany({ where: { workspaceId: id, userId: user.id, message: { conversationId: cid } }, orderBy: { createdAt: "asc" } });
    const made = madeImages({ workspaceId: id, userId: user.id, files: chatFiles, project: projectRow });
    const image = imageTool(await loadImageKeys(id), made.media, made.source);

    const linked = await prisma.chatMessage.findMany({ where: { conversationId: cid, goalId: { not: null } }, orderBy: { createdAt: "desc" }, take: 3, select: { goalId: true } });
    const goals = await prisma.goal.findMany({ where: { id: { in: linked.map((l) => l.goalId!) }, workspaceId: id }, include: { tasks: { orderBy: { position: "asc" }, include: { agent: { select: { name: true } } } } }, orderBy: { createdAt: "asc" } });
    const workspace = await prisma.workspace.findUniqueOrThrow({ where: { id } });
    const recent = [...history.slice(-3).map((h) => h.content), message].join("\n");
    const instructions = [
      headInstructions(nova, workspace.name, null, await loadRoster(id)),
      conversationGoalsContext(goals.map((g) => ({ text: g.text, status: g.status, summary: g.summary, tasks: g.tasks.map((t) => ({ title: t.title, agentName: t.agent.name, status: t.status, result: t.result })) }))),
      // Pages written in chat follow the same design rules as the team's work; video work follows the video guide.
      isVideoWork(recent, { attachments: chatFiles.map((f) => f.name) }) ? VIDEO_GUIDE : isVisual(recent) ? DESIGN_GUIDE : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    const latestGoalId = goals.at(-1)?.id ?? null;

    await streamReply(req, reply, watch, {
      actor: { ...nova, model, connection: conn },
      tools: withFiles(),
      limit: 6,
      instructions,
      turns,
      start: { userMessageId: userMsg.id },
      save: async (r) => {
        const saved = await prisma.chatMessage.create({
          data: { workspaceId: id, agentId: nova.id, userId: user.id, conversationId: cid, role: "assistant", content: r.text, status: r.status, connectionId: conn.id, kind: conn.kind, model: r.model, inputTokens: r.inputTokens, outputTokens: r.outputTokens, errorCode: r.errorCode, errorMessage: r.errorMessage, toolUses: r.toolUses, visionFallback: r.visionFallback },
        });
        await saveChatEdits(id, saved.id, projectRow?.id ?? null, writer.edits);
        await made.link({ messageId: saved.id });
        const suggestion = r.status === "complete" ? parseSuggestion(r.text) : null;
        if (!suggestion?.goal) return saved;
        // Work requests become a plan right away; nothing runs until the owner presses Start.
        try {
          const goalText = withReferences(suggestion.goal, message);
          const goal = await createGoal({
            workspaceId: id,
            userId: user.id,
            text: goalText,
            referenceText: message,
            referenceConnectionId: conn.id,
            newProject: suggestion.newProject || project.kind === "new",
            projectId: project.kind === "existing" ? project.id : latestGoalId ? undefined : null,
            parentGoalId: latestGoalId,
            log: (e) => req.log.error(e),
            beforePlan: (goalId) => linkGoalAttachments(goalId, userMsg.id, cid, message),
          });
          await prisma.chatMessage.update({ where: { id: saved.id }, data: { goalId: goal.id } });
        } catch (e) {
          if (!(e instanceof HttpError)) throw e;
          await prisma.chatMessage.update({ where: { id: saved.id }, data: { planBlocked: e.code === "busy" ? "busy" : e.message } });
        }
        return saved;
      },
    });
  });
}
