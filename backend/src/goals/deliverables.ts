import { z } from "zod";
import { isMobileDesign } from "./mobile.js";
import type { PlanT } from "./plan.js";
import { ReferencePolicy } from "./design.js";

export const DeliverableKind = z.enum(["website", "full_stack_web", "mobile_design"]);
export type Kind = z.infer<typeof DeliverableKind>;
const titles: Record<Kind, string> = { website: "Website", full_stack_web: "Full-stack web app", mobile_design: "Mobile design (HTML)" };
export const Deliverables = z.array(z.object({ kind: DeliverableKind, title: z.string().trim().min(1).max(100).optional() })
  .transform(({ kind, title }) => ({ kind, title: title ?? titles[kind] }))).min(1).max(3)
  .refine((items) => new Set(items.map((d) => d.kind)).size === items.length, "List each deliverable kind only once");

export const mobilePage = (text: string) => /^(?:Design a mobile app:|Mobile app design changes:)/i.test(text.trim());
const website = /\b(?:web[\s-]?(?:site|page|app(?:lication)?)s?|landing page|pricing page|home ?page|marketing site|portfolio site|online store|ecommerce site)\b/i;
const mobile = /\b(?:mobile|ios|android|iphone|phone|smartphone)[\s-]+(?:(?!(?:friendly|web|responsive|website|site|and|or)\b)[\w-]+[\s-]+){0,3}(?:app(?:lication)?s?|designs?|screens?|ui|ux|mockups?|prototypes?|wireframes?)\b/i;
const full = /\bfull[\s-]?stack\b/i;
const data = /\b(?:back[\s-]?end|database|authentication|server[\s-]?side|persist(?:ent|ence)?|postgres(?:ql)?|supabase|firebase)\b/i;

/** Conservative fallback for older models. A phone-friendly website isn't a mobile app. */
export function inferDeliverableKinds(text: string): Kind[] {
  if (mobilePage(text)) return ["mobile_design"];
  const request = text.replace(/https?:\/\/\S+/gi, "");
  const web = website.test(request) || /\b(?:design|redesign|build|create|make)\b[^.!?\n]{0,75}\b(?:site|dashboard)\b/i.test(request);
  const stack = full.test(request) || ((web || /\b(?:saas|dashboard|web)\b/i.test(request)) && data.test(request) &&
    !/\b(?:frontend[- ]only|static only|(?:no|without)(?: a)? (?:backend|database))\b/i.test(request));
  const paired = web && mobile.test(request) && /[&+;,]|\b(?:and|plus|alongside|also)\b/i.test(request);
  const phone = web ? paired : (mobile.test(request) && /\b(?:design(?:s|ing)?|redesign|ui|ux|screens?|mockups?|wireframes?|prototypes?)\b/i.test(request)) || isMobileDesign(request);
  const kinds: Kind[] = [];
  if (web && (!stack || /\b(?:landing page|marketing site)\b.*(?:\band\b|\+).*full[\s-]?stack/i.test(request))) kinds.push("website");
  if (stack) kinds.push("full_stack_web");
  if (phone) kinds.push("mobile_design");
  return kinds;
}

const Manifest = z.object({
  version: z.literal(1), source: z.enum(["planned", "inferred"]), deliverables: Deliverables,
  byTask: z.array(DeliverableKind).min(1).max(6),
  references: ReferencePolicy.optional(),
}).refine((m) => m.byTask.every((k) => m.deliverables.some((d) => d.kind === k)) &&
  m.deliverables.every((d) => m.byTask.includes(d.kind)), "Every output needs a task and every task needs one declared output.");
export type Manifest = z.infer<typeof Manifest>;

/** Stored once on task zero in a reserved namespace, separate from the brief/brand filename keys.
 * Tasks are replaced atomically on plan edits. Never use an old position to guess an edited assignment. */
export function readManifest(tasks: { position: number; contextRevisions: unknown }[]): Manifest | null {
  const first = tasks.find((t) => t.position === 0);
  const parsed = Manifest.safeParse((first?.contextRevisions as { $deliverables?: unknown } | null)?.$deliverables);
  if (!parsed.success || parsed.data.byTask.length !== tasks.length || new Set(tasks.map((t) => t.position)).size !== tasks.length) return null;
  if (tasks.some((t) => !parsed.data.byTask[t.position])) return null;
  return parsed.data;
}

export function deliveryDTO(manifest: Manifest | null) {
  return { deliverables: manifest?.deliverables ?? [], deliverableSource: manifest?.source ?? null,
    referenceImages: manifest?.references?.images };
}

export const deliverySelection = { position: true, contextRevisions: true, title: true, instructions: true, deliverable: true } as const;

function taskKind(task: TaskHint, candidates: Kind[]) {
  const text = [task.title, task.deliverable, task.instructions].join(" ");
  if (candidates.includes("mobile_design") && (mobile.test(text) || /(?:\bscreens\/|\bdesign\/(?:identity|screens)\.md)/i.test(text))) return "mobile_design";
  if (candidates.includes("full_stack_web") && (full.test(text) || data.test(text) || /\bapi\b/i.test(text))) return "full_stack_web";
  const web = candidates.filter((k) => k !== "mobile_design");
  if (web.length === 1 && (website.test(text) || /\bindex\.html?\b/i.test(text))) return web[0];
  return undefined;
}

/** Returns a corrective message for the existing JSON-repair turn or the plan editor. */
type TaskHint = Pick<PlanT["tasks"][number], "title" | "instructions" | "deliverable" | "deliverableKind">;
export function resolveManifest(text: string, plan: { deliverables?: PlanT["deliverables"]; tasks: TaskHint[] }, previous: Manifest | null = null): Manifest | string | null {
  const requested = inferDeliverableKinds(text);
  const outputs = plan.deliverables ?? previous?.deliverables ?? requested.map((kind) => ({ kind, title: titles[kind] }));
  if (!outputs.length) return null;
  const kinds = outputs.map((d) => d.kind);
  if (mobilePage(text) && (kinds.length !== 1 || kinds[0] !== "mobile_design")) return "The Mobile App page requires mobile_design only.";
  if (requested.some((k) => !kinds.includes(k) && !(k === "website" && requested.length === 1 && kinds.includes("full_stack_web")))) return "Include separate outputs for " + requested.join(" and ") + ".";
  if (kinds.includes("mobile_design") && !requested.includes("mobile_design") && !previous) return "Do not infer mobile screens from an unspecified app.";
  const byTask = plan.tasks.map((task) => task.deliverableKind ?? (kinds.length === 1 ? kinds[0] : taskKind(task, kinds)));
  const source = plan.deliverables && (!previous || JSON.stringify(previous.deliverables) !== JSON.stringify(plan.deliverables) || previous.byTask.join() !== byTask.join())
    ? "planned" : previous?.source ?? "inferred";
  const result = Manifest.safeParse({ version: 1, source, deliverables: outputs, byTask,
    ...(previous?.references ? { references: previous.references } : {}) });
  return result.success ? result.data : "Split the work into separate tasks. Set each task's deliverableKind and cover every deliverable: " + kinds.join(", ");
}

/** Old records: infer only where the text and task cues support one unambiguous mapping. */
export function goalManifest(goal: { text: string; tasks: (TaskHint & { position: number; contextRevisions: unknown })[] }) {
  const stored = readManifest(goal.tasks);
  if (stored || !goal.tasks.length) return stored;
  const inferred = resolveManifest(goal.text, { tasks: [...goal.tasks].sort((a, b) => a.position - b.position) });
  return typeof inferred === "string" ? null : inferred;
}

export function taskRows(goalId: string, plan: PlanT, manifest: Manifest | null) {
  return plan.tasks.map(({ deliverableKind: _kind, ...task }, position) => ({
    goalId, position, ...task, ...(position === 0 && manifest ? { contextRevisions: { $deliverables: manifest } } : {}),
  }));
}

const scope: Record<Kind, string> = {
  website: "Build or review only the website for this task. Keep its entry separate from screens/. Check desktop and responsive layout; do not make phone app screens.",
  full_stack_web: "Scope this task to the full-stack web app. Specify the UI to API to persistent data flow, error states and how to verify it. Distinguish implementation from a mock. Text and static previews do not establish that a server or database works.",
  mobile_design: "Only the mobile HTML design belongs to this task. Keep screens in screens/ and identity in design/. Do not overwrite the website or claim native code, device testing or a working backend.",
};
export const deliveryScope = (kind?: Kind | null) => kind ? "DELIVERABLE TYPE: " + kind + "\n" + scope[kind] : "";
export const scopeGap = (kind?: Kind | null) => kind === "mobile_design"
  ? "HTML screen design only. Mobile rendering and interactions were not tested."
  : kind === "full_stack_web" ? "Server and database behavior has not been tested." : null;
