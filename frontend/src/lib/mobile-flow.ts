import { phoneScreens, type PhoneScreen } from "./screens.ts";

export type SavedScreen = PhoneScreen & { revision?: number };
export type MobileFlowStep = { screen: string; action?: string; html: string; revision: number };

/** Only a saved manifest opts this project into the static prototype viewer. */
export function phoneGallery(entries: { path: string; revision: number; kind?: string }[]) {
  const files = new Map(entries.filter((e) => e.kind !== "dir").map((e) => [e.path, e.revision]));
  const screens = phoneScreens([...files.keys()]).map((s) => ({ ...s, revision: files.get(s.path) }));
  return { screens, flowRevision: files.get("design/flow.json") };
}

const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

/** The server validates the manifest and HTML. Never turn a path or action into a URL or an event. */
export function parseMobileFlow(value: unknown, screens: SavedScreen[], manifestRevision?: number): MobileFlowStep[] | null {
  if (!record(value) || value.status !== "ready" || value.scope !== "structure_only" || value.version !== 1) return null;
  if (manifestRevision !== undefined && value.manifestRevision !== manifestRevision) return null;
  if (!Array.isArray(value.steps) || value.steps.length < 3 || value.steps.length > 8) return null;
  const remaining = new Map(screens.map((s) => [s.path.toLowerCase(), s]));
  const steps: MobileFlowStep[] = [];
  for (const step of value.steps) {
    if (!record(step)) return null;
    const { screen, action, html, revision } = step;
    if (typeof screen !== "string" || !/^screens\/[A-Za-z0-9][A-Za-z0-9_-]{0,95}\.html?$/.test(screen)) return null;
    if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 1) return null;
    const saved = remaining.get(screen.toLowerCase());
    if (!saved || saved.path !== screen || (saved.revision !== undefined && saved.revision !== revision)) return null;
    remaining.delete(screen.toLowerCase());
    if (typeof html !== "string" || !html.trim() || html.length > 128 * 1024 + 256) return null;
    if (steps.length === value.steps.length - 1) {
      if ("action" in step) return null;
      steps.push({ screen, html, revision });
    } else {
      if (typeof action !== "string" || !action.trim() || action.length > 60 || /[<>\p{Cc}\p{Cf}]/u.test(action)) return null;
      if (/(?:\w+:\/\/|^(?:data|javascript|file):)/i.test(action.trim())) return null;
      steps.push({ screen, html, revision, action: action.trim() });
    }
  }
  return steps;
}
