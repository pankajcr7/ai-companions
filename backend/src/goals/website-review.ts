import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { Project } from "../generated/prisma/client.js";
import { previewEntry, previewType } from "../files/preview.js";
import { exclusionReason, normalizePath, PRIVATE_KEY } from "../files/rules.js";

type Candidate = { path: string; content: string; revision?: number };
type StaticFile = { path: string; type: string; data: string };
const shot = <W extends number, H extends number>(width: W, height: H) => z.object({
  width: z.literal(width), height: z.literal(height), overflowPx: z.number().int().nonnegative().optional(),
  mime: z.literal("image/png"), data: z.string().min(1).max(7 * 1024 * 1024),
});
export const ViewportPair = z.tuple([shot(390, 844), shot(1440, 900)]);
export type WebsiteCapture =
  | { status: "captured"; shots: z.infer<typeof ViewportPair> }
  | { status: "unavailable"; reason: string };

const worker = fileURLToPath(new URL("../../../frontend/scripts/review-website.mjs", import.meta.url));
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_FILES = 40;
const pageFile = /\.html?$/i;
const assetFile = /\.(?:css|png|jpe?g|webp|gif|svg|woff2?|ttf)$/i;
export const isWebsiteFile = (path: string) => pageFile.test(path) || /\.css$/i.test(path);

// Resolve only passive assets already inside this project. Never fetch a URL,
// load arbitrary source files or let the renderer read a folder itself.
function linkedAssets(path: string, text: string) {
  const base = new URL(path.split("/").map(encodeURIComponent).join("/"), "https://preview.invalid/");
  const paths = new Set<string>();
  for (const m of text.matchAll(/(?:\b(?:src|href)\s*=\s*|url\(\s*|@import\s+)["']?([^"'\s)<>]+)/gi)) {
    if (m[1].length > 1024) continue;
    const url = new URL(m[1], base);
    if (url.origin !== base.origin || !assetFile.test(url.pathname)) continue;
    paths.add(decodeURIComponent(url.pathname.slice(1)));
    if (paths.size > MAX_FILES) throw new Error("Too many assets");
  }
  return paths;
}

async function render(input: string, signal: AbortSignal) {
  if (Buffer.byteLength(input) > 12 * 1024 * 1024) throw new Error("Oversize capture");
  const output = await new Promise<string>((resolve, reject) => {
    const child = execFile(process.execPath, [worker], {
      // No inherited provider credentials, preview links or user profile.
      env: process.platform === "win32" ? { SystemRoot: process.env.SystemRoot } : {},
      signal, timeout: 20_000, maxBuffer: 14 * 1024 * 1024, encoding: "utf8",
    }, (err, stdout) => err ? reject(err) : resolve(stdout));
    child.stdin?.on("error", reject);
    child.stdin?.end(input);
  });
  const shots = ViewportPair.parse(JSON.parse(output));
  for (const s of shots) {
    const png = Buffer.from(s.data, "base64");
    if (png.length < 24 || png.readBigUInt64BE() !== 0x89504e470d0a1a0an ||
        png.readUInt32BE(16) !== s.width || png.readUInt32BE(20) !== s.height) throw new Error("Invalid capture");
  }
  return shots;
}

/** Render the task's latest proposed bytes, not the last published project.
 * Only one static document per pass. React/Next shells, missing styles,
 * conflicts and unavailable browser dependencies must not produce a pass. */
export async function captureWebsite(files: Candidate[], signal: AbortSignal, project?: Project): Promise<WebsiteCapture> {
  // Bound the whole pass as well as the browser, including reads from a connected device.
  signal.throwIfAborted();
  const stop = AbortSignal.any([signal, AbortSignal.timeout(25_000)]);
  const timeout = new Promise<WebsiteCapture>((resolve) => {
    stop.addEventListener("abort", () => resolve({ status: "unavailable", reason: "capture_unavailable" }), { once: true });
  });
  const result = await Promise.race([snapshot(files, stop, project), timeout]);
  signal.throwIfAborted();
  return result;
}

async function snapshot(files: Candidate[], signal: AbortSignal, project?: Project): Promise<WebsiteCapture> {
  try {
    signal.throwIfAborted();
    const source = project ? await import("../files/source.js") : null;
    const list = async () => new Map((project && source ? await source.listEntries(project) : [])
      .filter((e) => e.kind === "file").map((e) => [e.path, e]));
    const saved = await list();
    const proposed = new Map(files.map((f) => [f.path, f]));
    const changed = [...proposed.keys()].filter(isWebsiteFile);
    const pages = changed.filter((p) => pageFile.test(p));
    const entry = previewEntry(pages.length ? pages : [...saved.keys()]);
    if (!entry || pages.length > 1 || !changed.length) throw new Error("No single website entry");

    const resources: StaticFile[] = [];
    const pending = new Set([entry]);
    let bytes = 0;
    for (const path of pending) {
      signal.throwIfAborted();
      const normalized = normalizePath(path);
      if (!normalized.ok || normalized.path !== path || exclusionReason(path, "file") || resources.length >= MAX_FILES ||
          (path !== entry && !assetFile.test(path))) throw new Error("Invalid static resource");
      const change = proposed.get(path);
      const base = saved.get(path);
      if (change?.revision !== undefined && (base?.revision ?? 0) !== change.revision) throw new Error("Stale candidate");
      if (!change && (!base?.blobHash || !source || !project || base.size > MAX_BYTES - bytes)) throw new Error("Missing asset");
      const data = change ? Buffer.from(change.content, "utf8") : await source!.readBytes(project!, base!);
      bytes += data.length;
      if (bytes > MAX_BYTES) throw new Error("Oversize snapshot");
      if (isWebsiteFile(path) || /\.svg$/i.test(path)) {
        const text = data.toString("utf8");
        if (PRIVATE_KEY.test(text)) throw new Error("Invalid text");
        if (isWebsiteFile(path)) for (const asset of linkedAssets(path, text)) pending.add(asset);
      }
      resources.push({ path, type: previewType(path), data: data.toString("base64") });
    }
    const shots = await render(JSON.stringify({ entry, files: resources, changed }), signal);
    signal.throwIfAborted();
    const latest = await list();
    if (resources.some(({ path }) => saved.get(path)?.revision !== latest.get(path)?.revision)) throw new Error("Preview changed");
    return { status: "captured", shots };
  } catch {
    return { status: "unavailable", reason: "capture_unavailable" };
  }
}
