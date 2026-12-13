import { expect, test, type Page } from "@playwright/test";
import type { Snapshot } from "../src/lib/types";

const slug = "fixture-history";
const workspaceId = "fixture-chat-workspace";
const base = "/w/" + slug;
const updatedAt = "2026-12-13T12:00:00Z";

async function mockHistory(page: Page, options: { count?: number; getListStatus?: () => Promise<number> } = {}) {
  const snapshot: Snapshot = {
    workspace: { id: workspaceId, name: "History fixture", slug, qualityChecks: true },
    role: options.count === 0 ? "viewer" : "owner",
    departments: [{ id: "studio", name: "Studio", sortOrder: 0 }],
    agents: [{
      id: "nova", name: "Nova", role: "Head agent", kind: "ai", isHead: true,
      departmentId: "studio", managerId: null, workingStyle: "", status: "active",
      connectionId: "fixture-ai", model: "fixture-model",
      appearance: { style: "robot", color: "#888888", head: "round", eyes: "visor", accessory: "antenna" },
    }],
    layout: { zones: [], desks: {} },
    preferences: { theme: "light", reducedMotion: true, calmMode: false },
    connections: [{ id: "fixture-ai", kind: "openai", label: "Fixture AI", hint: "", status: "connected" }],
  };
  const conversations = [
    { id: "current", title: "Current chat", updatedAt },
    { id: "earlier", title: "Earlier chat", updatedAt: "2026-12-12T12:00:00Z" },
    { id: "cafe", title: "Café menu notes", updatedAt: "2026-12-09T12:00:00Z" },
    ...Array.from({ length: 5 }, (_, n) => ({ id: "sample-" + n, title: "Sample " + n, updatedAt: "2026-11-22T12:00:00Z" })),
  ].slice(0, options.count);
  const messages = (id: string) => {
    if (id === "earlier") {
      return [{ id: "earlier-reply", role: "assistant", content: "Earlier reply", status: "complete", createdAt: updatedAt }];
    }
    if (id !== "current") return [];
    return Array.from({ length: 22 }, (_, n) => ({
      id: "message-" + n, role: n % 2 === 0 ? "user" : "assistant", content: "Message " + n, status: "complete", createdAt: updatedAt,
    }));
  };
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const root = "/api/workspaces/" + workspaceId;
    const listPath = root + "/conversations";
    if (path === "/api/workspaces/by-slug/" + slug) return route.fulfill({ json: snapshot });
    if (path === root + "/projects") return route.fulfill({ json: { projects: [{id:"demo-project",name:"Demo project",fileCount:0,totalBytes:0,updatedAt}] } });
    if (path === root + "/goals") return route.fulfill({ json: { goals: [] } });
    if (path === listPath) {
      if (req.method() === "POST") {
        conversations.unshift({ id: "created", title: "New conversation", updatedAt });
        return route.fulfill({ json: { id: "created" } });
      }
      const status = await options.getListStatus?.() ?? 200;
      if (status !== 200) return route.fulfill({ status, json: { message: "Could not load chats" } });
      return route.fulfill({ json: { conversations } });
    }
    if (path.startsWith(listPath + "/")) {
      const id = path.slice(listPath.length + 1);
      const index = conversations.findIndex((chat) => chat.id === id);
      if (index < 0) return route.fulfill({ status: 404, json: {} });
      if (req.method() === "PATCH") {
        conversations[index].title = req.postDataJSON().title;
        return route.fulfill({ json: { conversation: conversations[index] } });
      }
      if (req.method() === "DELETE") {
        conversations.splice(index, 1);
        return route.fulfill({ json: { ok: true } });
      }
      return route.fulfill({ json: { messages: messages(id) } });
    }
    return route.fulfill({ status: 404, json: {} });
  });
}

test("chat history opens from the mobile chat header and preserves keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.clock.setFixedTime(new Date(updatedAt));
  await mockHistory(page);
  await page.goto(base);

  const trigger = page.getByRole("button", { name: "Chat history" });
  const dialog = page.getByRole("dialog", { name: "Chat history" });
  await expect(trigger).toBeVisible();
  expect(await trigger.evaluate((button) => button.getBoundingClientRect().right)).toBeLessThanOrEqual(320);
  await expect(dialog).toHaveCount(0);
  await trigger.focus();
  await trigger.press("Enter");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS("width", "320px");
  expect(await dialog.evaluate(node => node.getBoundingClientRect().bottom)).toBe(760);
  await expect(dialog.getByRole("button", { name: "Close chat history" })).toBeFocused();

  const search = dialog.getByRole("searchbox", { name: "Search chats" });
  await search.fill("earlier");
  await expect(dialog.getByRole("button", { name: "Current chat", exact: true })).toHaveCount(0);
  await search.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(search).toHaveValue("");
  await search.fill("earlier");
  await dialog.getByRole("button", { name: "Earlier chat", exact: true }).click();
  await expect(page.getByRole("log", { name: "Chat with Nova" })).toContainText("Earlier reply");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(dialog.getByRole("button", { name: "Earlier chat", exact: true })).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("history keeps rename, delete and New chat; the hidden message track still scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 815 });
  await mockHistory(page);
  await page.goto(base);
  const log = page.getByRole("log", { name: "Chat with Nova" });
  await expect(log).toContainText("Message 21");
  await expect(log).toHaveCSS("scrollbar-width", "none");
  await expect(log.locator(".chat-message-assistant").first()).toHaveCSS("border-top-width", "0px");
  await expect(page.getByRole("navigation", { name: "Conversations" }).getByRole("button", { name: "New chat" })).toBeVisible();
  await log.evaluate((node) => { node.scrollTop = 0; });
  await log.focus();
  await page.keyboard.press("PageDown");
  await expect.poll(() => log.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);

  const trigger = page.getByRole("button", { name: "Chat history" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Chat history" });
  await dialog.getByRole("button", { name: "Options for Earlier chat" }).click();
  await dialog.getByRole("button", { name: "Rename", exact: true }).click();
  await dialog.getByRole("textbox", { name: "Chat name" }).press("Escape");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Options for Earlier chat" })).toBeFocused();

  await dialog.getByRole("button", { name: "Options for Earlier chat" }).click();
  await dialog.getByRole("button", { name: "Rename", exact: true }).click();
  await dialog.getByRole("textbox", { name: "Chat name" }).fill("Renamed thread");
  await dialog.getByRole("button", { name: "Save chat name" }).click();
  await expect(dialog.getByRole("button", { name: "Renamed thread", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Options for Renamed thread" }).click();
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await dialog.getByRole("button", { name: "Keep chat" }).click();
  await expect(dialog.getByRole("button", { name: "Renamed thread", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Options for Renamed thread" }).click();
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await dialog.getByRole("button", { name: "Delete chat", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Renamed thread", exact: true })).toHaveCount(0);
  await dialog.getByRole("button", { name: "New chat" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "What would you like to create?" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Conversations" }).getByRole("button", { name: "New conversation", exact: true })).toHaveAttribute("aria-current", "page");
});

test("the desktop history shows dated groups, stable row actions and accent-insensitive search", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.clock.setFixedTime(new Date(updatedAt));
  await mockHistory(page);
  await page.goto(base);
  const history = page.getByRole("navigation", { name: "Conversations" });
  await expect(history.getByRole("heading", { level: 3 })).toHaveText(["Today", "Yesterday", "Previous 7 days", "November 2026"]);
  const current = history.getByRole("region", { name: "Today" }).getByRole("button", { name: "Current chat", exact: true });
  await expect(current).toHaveAttribute("aria-current", "page");
  await expect(current.locator("time")).toHaveAttribute("datetime", updatedAt);
  const options = history.getByRole("button", { name: "Options for Current chat" });
  await expect(options).toHaveCSS("opacity", "1");
  await options.press("Enter");
  await expect(history.getByRole("button", { name: "Rename" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(options).toBeFocused();
  await expect(options).toHaveAttribute("aria-expanded", "false");

  const search = history.getByRole("searchbox", { name: "Search chats" });
  await search.fill("notes  cafe");
  await expect(history.getByRole("status")).toHaveText("1 result");
  await expect(history.getByRole("button", { name: "Café menu notes", exact: true })).toBeVisible();
  await expect(current).toHaveCount(0);
  await search.fill("does not exist");
  await expect(history.getByRole("status")).toHaveText("No chats match your search.");
  await history.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toBeFocused();
  await expect(current).toBeVisible();
});

test("history has recoverable loading and error states, even with one or zero chats", async ({ page }) => {
  let release: () => void = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  let status = 503;
  await mockHistory(page, { count: 1, getListStatus: async () => { await gate; return status; } });
  await page.goto(base);
  const history = page.getByRole("navigation", { name: "Conversations" });
  await expect(history.getByRole("status", { name: "Loading chats" })).toBeVisible();
  release();
  await expect(history.getByRole("alert")).toBeVisible();
  status = 200;
  await history.getByRole("button", { name: "Try again" }).click();
  await expect(history.getByRole("searchbox", { name: "Search chats" })).toBeVisible();
  await expect(history.getByRole("button", { name: "Current chat", exact: true })).toBeVisible();
  await page.unroute("**/api/**");
  await mockHistory(page, { count: 0 });
  await page.reload();
  await expect(history.getByRole("status")).toContainText("No chats yet");
  await expect(history.getByRole("searchbox")).toHaveCount(0);
  await expect(history.getByRole("button", { name: "New chat" })).toHaveCount(0);
});
