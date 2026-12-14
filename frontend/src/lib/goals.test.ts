import assert from "node:assert/strict";
import { test } from "node:test";
import { DELIVERABLE_LABEL, parseCommand, pendingChanges, planBody, planSentence, reviewLabel, removeTask, type DraftTask, type EditDTO } from "./goals.ts";

test("chat: sends to Nova's chat; everything else is a goal", () => {
  assert.deepEqual(parseCommand("  chat: hello Nova "), { kind: "chat", text: "hello Nova" });
  assert.deepEqual(parseCommand("CHAT:hi"), { kind: "chat", text: "hi" });
  assert.deepEqual(parseCommand("Launch the site"), { kind: "goal", text: "Launch the site" });
});

test("removing a task renumbers dependencies", () => {
  const t = (dependsOn: number[]): DraftTask => ({ agentId: "a", title: "t", instructions: "i", deliverable: "d", criteria: ["c"], dependsOn });
  const out = removeTask([t([]), t([0]), t([0, 1]), t([2])], 1);
  assert.deepEqual(out.map((x) => x.dependsOn), [[], [0], [1]]);
});

test("the editor keeps mixed output assignments and labels phone work as HTML design", () => {
  assert.deepEqual(DELIVERABLE_LABEL, { website: "Website", full_stack_web: "Full-stack web app", mobile_design: "Mobile design (HTML)" });
  const outputs = [{ kind: "website" as const, title: "Booking site" }, { kind: "mobile_design" as const, title: "Phone flow" }];
  const tasks = outputs.map(({ kind, title }, i) => ({
    agentId: "a", title, instructions: "Prepare a draft", deliverable: "One file", deliverableKind: kind, criteria: ["Ready"], dependsOn: i ? [0] : [],
  }));
  const body = planBody({ deliverables: outputs, deliverableSource: "inferred" }, tasks, "Bookings", null);
  assert.deepEqual(body, { deliverables: outputs, tasks, projectName: "Bookings", brief: null });
  assert.deepEqual(body.tasks.map((t) => t.deliverableKind), ["website", "mobile_design"]);
});

test("editing legacy or unrelated work never sends an empty deliverables array", () => {
  for (const goal of [null, {}, { deliverables: [] }]) {
    assert.equal("deliverables" in planBody(goal, []), false);
  }
});

test("plan rows read as plain sentences", () => {
  assert.equal(planSentence("Lina", "Design the landing page"), "Lina will design the landing page");
  assert.equal(planSentence("Sana", "API docs"), "Sana will work on: API docs");
  assert.equal(planSentence("Omar", "write 7 posts"), "Omar will write 7 posts");
});

test("pending changes are counted so the card can say they're waiting", () => {
  const e = (status: EditDTO["status"], taskId = "t1"): EditDTO => ({ id: Math.random().toString(), taskId, path: "a", baseRevision: 1, note: "", status, reason: null });
  assert.deepEqual(pendingChanges({ edits: [e("pending"), e("applied"), e("pending", "t2"), e("stale")] }), { count: 2, firstTaskId: "t1" });
  assert.deepEqual(pendingChanges({ edits: [e("applied")] }), { count: 0, firstTaskId: null });
});

test("Nova reports only the evidence actually reviewed, not the number of fixes requested", () => {
  assert.equal(reviewLabel(null), null);
  assert.equal(reviewLabel({ rounds: 1, approved: true, status: "verified", scope: "text" }), "Nova reviewed the text");
  assert.equal(reviewLabel({ rounds: 2, approved: true, status: "verified", scope: "text_and_screenshot" }), "Nova reviewed the text and a screenshot");
  assert.equal(reviewLabel({ rounds: 1, approved: true, status: "verified", scope: "text_and_viewports" }), "Nova reviewed the text and two layouts (390px and 1440px)");
  assert.equal(reviewLabel({ rounds: 2, approved: false, status: "needs_changes", scope: "text" }), "Nova asked for more changes");
});

test("missing evidence and legacy flags never read as successful reviews", () => {
  assert.equal(reviewLabel({ rounds: 0, approved: true }), "Unverified · previous review");
  assert.equal(reviewLabel({ rounds: 1, approved: true, status: "verified" }), "Unverified · previous review");
  const conflicting = { rounds: 0, approved: true, status: "verified", scope: "text" } as const;
  assert.equal(reviewLabel({ ...conflicting, fixes: [["Add pricing."]] }), "Unverified · previous review");
  assert.equal(reviewLabel({ ...conflicting, reason: "unavailable" }), "Unverified · review unavailable");
  const unchecked = { rounds: 0, approved: false, status: "unverified" } as const;
  assert.equal(reviewLabel({ ...unchecked, reason: "disabled" }), "Unverified · checks off");
  assert.equal(reviewLabel({ ...unchecked, reason: "invalid_review" }), "Unverified · invalid review");
  assert.equal(reviewLabel({ ...unchecked, reason: "unavailable" }), "Unverified · review unavailable");
  assert.equal(reviewLabel({ ...unchecked, reason: "no_evidence" }), "Unverified · no evidence");
  assert.equal(reviewLabel({ ...unchecked, reason: "capture_unavailable" }), "Unverified · website preview unavailable");
  assert.equal(reviewLabel({ ...unchecked, reason: "capture_unchanged" }), "Unverified · layouts unchanged");
  assert.equal(reviewLabel({ ...unchecked, reason: "vision_unavailable" }), "Unverified · images not reviewed");
  assert.equal(reviewLabel({ ...unchecked, reason: "legacy" }), "Unverified · previous review");
});
