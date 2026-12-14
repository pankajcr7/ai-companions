import { z } from "zod";

// A finished generation and a successful review are separate facts. Keep the
// old boolean for existing clients, but never infer approval from it alone.
const Scope = z.enum(["text", "text_and_screenshot", "text_and_viewports"]);
const Reason = z.enum(["disabled", "unavailable", "invalid_review", "legacy", "no_evidence", "capture_unavailable", "capture_unchanged", "vision_unavailable"]);
const Decision = z.discriminatedUnion("status", [
  z.object({ status: z.literal("verified"), approved: z.literal(true), scope: Scope, reason: z.never().optional() }),
  z.object({ status: z.literal("needs_changes"), approved: z.literal(false), scope: Scope }),
  z.object({ status: z.literal("unverified"), approved: z.literal(false), reason: Reason }),
]);
const History = z.object({ rounds: z.number().int().min(0).max(2), fixes: z.array(z.array(z.string())).max(3) });
export type ReviewDecision = z.infer<typeof Decision>;
export type TaskReview = ReviewDecision & z.infer<typeof History>;
export const unverified = (reason: z.infer<typeof Reason>) => ({ status: "unverified", approved: false, reason } as const);

/** Old approvals included unreadable replies. Keep their notes, not the pass. */
export function storedReview(raw: unknown): TaskReview {
  const decision = Decision.safeParse(raw);
  const history = History.safeParse(raw);
  if (decision.success && history.success) {
    const { rounds, fixes } = history.data;
    // An approval can have earlier fix requests, never an outstanding one.
    const consistent = fixes.length === rounds && fixes.every((group) => group.length && group.every((fix) => fix.trim()));
    if (!decision.data.approved || consistent) return { ...decision.data, ...history.data };
  }
  return { ...unverified("legacy"), ...(history.success ? history.data : { rounds: 0, fixes: [] }) };
}

export function reviewFields(t: { status: string; review: unknown; verdict: "meets" | "needs_eyes" | null; verdictNote: string | null }) {
  if (t.status !== "done") return { review: null, verdict: null, verdictNote: null };
  const review = storedReview(t.review);
  if (!review.approved && t.verdict !== "needs_eyes") {
    return { review, verdict: "needs_eyes" as const, verdictNote: null };
  }
  return { review, verdict: t.verdict, verdictNote: t.verdictNote };
}
