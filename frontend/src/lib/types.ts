import type { ToolUseDTO } from "./activity";
export type Role = "owner" | "admin" | "member" | "viewer";
export type Appearance = {
  style: "robot" | "orb";
  color: string;
  head: "square" | "round" | "tall";
  eyes: "dots" | "visor" | "wide";
  accessory: "none" | "antenna" | "headset" | "cap";
};
export type Agent = {
  id: string;
  name: string;
  role: string;
  kind: "ai" | "human";
  workingStyle: string;
  status: "active" | "paused" | "archived";
  isHead: boolean;
  departmentId: string | null;
  managerId: string | null;
  appearance: Appearance;
  connectionId: string | null;
  model: string | null;
};
export type Department = { id: string; name: string; sortOrder: number };
export type Zone = { departmentId: string; x: number; y: number; w: number; h: number };
export type Layout = { zones: Zone[]; desks: Record<string, { x: number; y: number }> };
export type Preferences = { theme: "system" | "light" | "dark"; reducedMotion: boolean; calmMode: boolean };
export type Snapshot = {
  workspace: { id: string; name: string; slug: string; qualityChecks: boolean };
  role: Role;
  departments: Department[];
  agents: Agent[];
  layout: Layout;
  preferences: Preferences;
  connections: ConnectionSummary[];
};
export type Me = { user: { id: string; name: string; email: string }; workspaces: { id: string; name: string; slug: string; role: Role }[] };

export const UNASSIGNED = "unassigned";
export const canEdit = (r: Role) => r !== "viewer";
export const canAdmin = (r: Role) => r === "owner" || r === "admin";
export const statusLabel = (a: Agent, thinking = false) => (thinking ? "Working" : { active: "Free", paused: "Paused", archived: "Former teammate" }[a.status]);

export type ProviderKind = "chatgpt" | "openai" | "anthropic" | "gemini" | "custom";
export type ConnectionStatus = "connected" | "error" | "reauth";
export type ConnectionSummary = { id: string; kind: ProviderKind; label: string; hint: string; status: ConnectionStatus };
export type Connection = ConnectionSummary & {
  baseUrl: string | null;
  lastCheckedAt: string | null;
  lastError: string | null;
  inputTokens: number;
  outputTokens: number;
};
export type ChatMessageDTO = {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: "complete" | "error" | "stopped";
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  goalId?: string | null;
  planBlocked?: string | null;
  toolUses?: ToolUseDTO[];
  edits?: ChatEditDTO[];
  attachments?: AttachmentDTO[];
  visionFallback?: boolean;
};
export type AttachmentDTO = { id: string; name: string; kind: "image" | "pdf" | "office" | "text" | "video"; mime: string; size: number; pages: number | null; scanned: boolean; url: string; viewUrl: string };
export type ChatEditDTO = { id: string; path: string; baseRevision: number; note: string; status: "pending" | "applied" | "rejected" | "stale"; reason: string | null };
export const PROVIDER_NAMES: Record<ProviderKind, string> = { chatgpt: "ChatGPT", openai: "OpenAI", anthropic: "Anthropic", gemini: "Google Gemini", custom: "Other service" };
export const CHATGPT_USAGE_URL = "https://chatgpt.com/settings/usage";
