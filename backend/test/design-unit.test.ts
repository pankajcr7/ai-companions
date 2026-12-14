import { expect, test, vi } from "vitest";
import { DesignBrief, designSkillFor, formatDesignBrief, ownerReferences, siteReferences, supportsReferenceImages } from "../src/goals/design.js";
import { designImages } from "../src/goals/design-images.js";
import * as store from "../src/files/store.js";
import type { Attachment } from "../src/generated/prisma/client.js";

const brief = {
  version: 1, audience: "Weekend hikers", action: "Save a walk", layout: "One route above the fold",
  typography: "Humanist sans", color: "Ink and moss", spacing: "8px scale", responsive: "Stack on narrow screens",
};

test("v1 decisions serialize as an editable brief and the model cannot invent reference evidence", () => {
  const parsed = DesignBrief.parse(brief);
  const output = formatDesignBrief(parsed, ownerReferences("Design a site like https://walks.example/"));
  expect(output).toMatch(/^DESIGN BRIEF v1\n/);
  expect(output).toContain("Main action: Save a walk");
  expect(output).toContain("walks.example (inspiration)");
  for (const value of Object.values(brief).slice(1)) expect(output).toContain(value);
  for (const bad of [{ color: "" }, { spacing: "long".repeat(80) }, { version: 2 }, { layout: "One\nTwo" }, { references: "owner approved" }]) {
    expect(DesignBrief.safeParse({ ...brief, ...bad }).success).toBe(false);
  }
});

test("only a known model on a recognized provider can receive reference pixels", () => {
  expect(supportsReferenceImages({ model: "gpt-4o-mini", connection: { kind: "openai" } })).toBe(true);
  expect(supportsReferenceImages({ model: "gpt-4o-mini", connection: { kind: "custom" } })).toBe(false);
  expect(supportsReferenceImages({ model: "unknown", connection: { kind: "openai" } })).toBe(false);
  expect(supportsReferenceImages({ model: null, connection: null })).toBe(false);
});

test("each owner reference gets its own role; a match direction never spreads to every URL", () => {
  const refs = ownerReferences("Use my uploaded image as inspiration. Match https://one.example/. Build a page like https://two.example/. Link to https://help.example/.");
  expect(refs).toEqual({ uploads: "inspiration", sites: [
    { url: "https://one.example/", role: "match" }, { url: "https://two.example/", role: "inspiration" },
  ] });
  expect(ownerReferences("Match my attached screenshot. Use https://ref.example/ as inspiration.")).toEqual({
    uploads: "match", sites: [{ url: "https://ref.example/", role: "inspiration" }],
  });
});

test("ordinary, excluded or unrelated links do not become design sources", () => {
  expect(siteReferences("Add a link to https://manual.example/. Terms: https://terms.example/")).toEqual([]);
  expect(siteReferences("Do not use https://skip.example/ as inspiration.")).toEqual([]);
  expect(siteReferences("Design a website. https://notes.example/")).toEqual([]);
});

test("choose the design skill by the individual task, not the project's overall theme", () => {
  const goal = "Make a marketing website and an operations dashboard with an API";
  const task = (title: string, deliverable: string) => ({ title, deliverable, instructions: "Follow the shared brief." });
  expect(designSkillFor("website", task("Marketing homepage", "Landing page"), goal)).toBe("editorial");
  expect(designSkillFor("website", task("Operations dashboard", "Dashboard UI"), goal)).toBe("product");
  expect(designSkillFor("full_stack_web", task("Booking API", "Database schema"), goal)).toBeNull();
  expect(designSkillFor("mobile_design", task("Dashboard screen", "HTML"), goal)).toBeNull();
  expect(designSkillFor(undefined, task("Research", "A list of dates"), goal)).toBeNull();
});

// Bounded synthetic buffers exercise byte accounting; the API tests use actual PNG uploads.
const input = (blobHash: string, size: number, overrides: Partial<Attachment> = {}) =>
  ({ name: blobHash + ".png", kind: "image", mime: "image/png", blobHash, size, ...overrides }) as Attachment;
const png = (size: number) => {
  const bytes = Buffer.alloc(size);
  Buffer.from("89504e470d0a1a0a0000000d494844520000000100000001", "hex").copy(bytes);
  return bytes;
};

test("disabled vision does not read blobs; enabled vision prefers the sanitized view", async () => {
  const read = vi.spyOn(store, "getBlob").mockResolvedValue(png(40));
  try {
    const images = [input("raw", 200, { viewHash: "safe", viewMime: "image/png" })];
    const off = await designImages(images, false, "inspiration");
    expect(off).toMatchObject({ parts: [], evidence: { status: "text_only", sent: 0, total: 1 } });
    expect(read).not.toHaveBeenCalled();
    const on = await designImages(images, true, "inspiration");
    expect(read.mock.calls).toEqual([["safe"]]);
    expect(on.evidence).toEqual({ status: "sent", sent: 1, total: 1 });
  } finally { read.mockRestore(); }
});

test("skip oversized, unreadable, mislabeled and over-budget attachments without dropping a later small image", async () => {
  const read = vi.spyOn(store, "getBlob").mockImplementation(async (hash) => {
    if (hash === "gone") throw new Error("Missing fixture");
    if (hash === "text") return Buffer.from("not a PNG");
    return png(hash === "first" ? 3_000_000 : 64);
  });
  try {
    const { parts, evidence } = await designImages([
      input("large", 3_750_001), input("gone", 20), input("text", 10), input("first", 3_000_000),
      input("over", 2_000_001), input("last", 64),
    ], true, "match");
    expect(read.mock.calls.map(([key]) => key)).toEqual(["gone", "text", "first", "last"]);
    expect(evidence).toEqual({ status: "partial", sent: 2, total: 6 });
    expect(parts.filter((p) => p.type === "image")).toHaveLength(2);
  } finally { read.mockRestore(); }
});
