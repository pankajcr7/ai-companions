import { expect, test } from "@playwright/test";
import type { ChatMessageDTO, Snapshot } from "../src/lib/types";

type FixtureWindow = Window & { emitAgentEvent?: (event: string, data: unknown) => void };

test("mobile chat follows real streamed steps and keeps the saved activity inspectable", async ({ page }) => {
  const base = "/w/fixture-agent-results";
  const workspace = { id: "fixture-agent-results", slug: "fixture-agent-results", name: "Studio fixture", qualityChecks: true };
  const snapshot: Snapshot = {
    workspace, role: "owner", departments: [], layout: { zones: [], desks: {} },
    agents: [{ id: "nova", name: "Nova", kind: "ai", role: "Head agent", isHead: true, status: "active", workingStyle: "",
      departmentId: null, managerId: null, appearance: { style: "robot", color: "#888888", head: "round", eyes: "visor", accessory: "antenna" },
      connectionId: "fixture-ai", model: "fixture-model" }],
    preferences: { theme: "light", reducedMotion: true, calmMode: false },
    connections: [{ id: "fixture-ai", kind: "openai", label: "Fixture AI", hint: "", status: "connected" }],
  };
  const createdAt = "2026-12-13T12:00:00Z";
  const message = "Summarize the project brief.";
  const result = "The brief calls for a homepage focused on the product range.";
  const common = { status: "complete" as const, model: null, inputTokens: null, outputTokens: null, errorCode: null, errorMessage: null, createdAt };
  const saved: ChatMessageDTO[] = [
    { ...common, id: "request", role: "user", content: message },
    { ...common, id: "result", role: "assistant", content: result, toolUses: [
      { name: "read_file", label: "project-brief.md", ok: true, ms: 19, chars: 100 },
      { name: "open_url", label: "Missing reference", ok: false, ms: 23, chars: 0 },
    ] },
  ];
  let completed = false;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/workspaces/by-slug/fixture-agent-results") return route.fulfill({ json: snapshot });
    if (path === "/api/me") return route.fulfill({ json: { user: { id: "fixture-user", name: "Fixture", email: "fixture@example.test" }, workspaces: [{ ...workspace, role: "owner" }] } });
    if (path.endsWith("/conversations")) return route.fulfill({ json: { conversations: [{ id: "fixture-chat", title: "Project brief", updatedAt: createdAt }] } });
    if (path.endsWith("/conversations/fixture-chat")) return route.fulfill({ json: { messages: completed ? saved : [] } });
    if (path.endsWith("/projects")) return route.fulfill({ json: { projects: [] } });
    if (path.endsWith("/goals")) return route.fulfill({ json: { goals: [] } });
    return route.fulfill({ status: 404, json: { error: { message: "Not part of this fixture." } } });
  });
  await page.addInitScript(() => {
    const fixture = window as FixtureWindow;
    const nativeFetch = window.fetch.bind(window);
    fixture.fetch = (input, init) => {
      if (typeof input !== "string" || !input.endsWith("/conversations/fixture-chat/messages") || init?.method !== "POST") return nativeFetch(input, init);
      const encoder = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({ start(controller) {
        fixture.emitAgentEvent = (event, data) => {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
          if (event === "done") controller.close();
        };
      } });
      return Promise.resolve(new Response(stream, { headers: { "content-type": "text/event-stream" } }));
    };
  });
  const emit = (event: string, data: unknown) => page.evaluate(([signal, payload]) => (window as FixtureWindow).emitAgentEvent?.(signal, payload), [event, data] as const);
  await page.goto(base);
  const chat = page.getByRole("region", { name: "Chat with Nova" });
  await chat.getByRole("textbox", { name: "Message Nova" }).fill(message);
  await chat.getByRole("button", { name: "Send", exact: true }).click();
  const live = page.getByRole("region", { name: "Live companion activity" });
  await expect(live).toContainText("Nova is thinking");
  await expect.poll(() => page.evaluate(() => Boolean((window as FixtureWindow).emitAgentEvent))).toBe(true);
  await emit("tool", { name: "read_file", label: "project-brief.md" });
  await expect(live).toContainText("Nova is reading a file");
  await expect(live.getByRole("list", { name: "Recent activity" })).toContainText("project-brief.md");
  if (process.env.AGENT_RESULT_SHOTS === "1") await page.screenshot({ path: "/tmp/ac-agent-live-mobile.png" });
  await emit("tool", { name: "open_url", label: "Missing reference" });
  await expect(live).toContainText("Nova is opening a page");
  await emit("delta", { text: result });
  await expect(live).toContainText("Nova is writing");
  completed = true;
  await emit("done", {});
  await expect(live).toHaveCount(0);
  await expect(chat.getByText(result, { exact: true })).toBeVisible();
  const activity = chat.getByRole("button", { name: "Read 1 file · 1 unfinished step", exact: true });
  await activity.click();
  const steps = chat.getByRole("list", { name: "Tool activity" });
  await expect(steps.getByRole("listitem")).toHaveCount(2);
  await expect(steps).toContainText("Didn’t finish");
  await expect(steps).toContainText("project-brief.md");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  if (process.env.AGENT_RESULT_SHOTS === "1") await page.screenshot({ path: "/tmp/ac-agent-result-mobile.png" });
});
