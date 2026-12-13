"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { ArrowUpRight, CaretDown, ChatCircle, ClockCounterClockwise, DeviceMobile, Eye, FolderSimple, Globe, PencilLine, Question, UsersThree, X } from "@phosphor-icons/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { isActive, type GoalDTO, type GoalListItem } from "@/lib/goals";
import type { ProjectSummary } from "@/lib/projects";
import type { HireSuggestion } from "@/lib/suggest";
import { isReady } from "@/lib/team";
import { useAppSidebar } from "../AppShell";
import { CompanionAvatar } from "../CompanionAvatar";
import { canEdit } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { ChatThread } from "../chat/ChatThread";
import { WorkingIndicator } from "../chat/WorkingIndicator";
import { CompanionForm } from "../CompanionForm";
import { GoalCard } from "../goals/GoalCard";
import { ConversationList } from "./ConversationList";
import { SetupCard } from "./SetupCard";
import { TeamStrip } from "./TeamStrip";
import { WorkspaceCast } from "./WorkspaceCast";
import { ContinueWorking } from "./ContinueWorking";
import { ProjectPreview, ResultPreviewContext, type PreviewSelection } from "../files/ProjectPreview";
import "../workspace-history.css";

const EXAMPLES = [
  { title: "Build a website", prompt: "Build a landing page for my bakery", icon: <Globe size={19} /> },
  { title: "Write content", prompt: "Write a week of Instagram posts", icon: <PencilLine size={19} /> },
  { title: "Research an idea", prompt: "Research three competitors and compare prices", icon: <ChatCircle size={19} /> },
  { title: "Design a mobile app", prompt: "Design a mobile app for ", icon: <DeviceMobile size={19} /> },
];

/** Home: a full-page conversation with Nova. Work requests become plan cards in the chat. */
export function ChatHome() {
  const { snapshot, wsPath, reload } = useWorkspace();
  const editable = canEdit(snapshot.role);
  const head = snapshot.agents.find((a) => a.isHead);
  const cast = [...(head && head.kind === "ai" && head.status !== "archived" ? [head] : []),
    ...snapshot.agents.filter((a) => !a.isHead && a.kind === "ai" && a.status === "active")].slice(0, 5);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const sidebar = useAppSidebar();
  const historyDialog = useRef<HTMLDialogElement>(null);
  const historyButton = useRef<HTMLButtonElement>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<HTMLDivElement | null>(null);
  const conversationTarget = historyOpen ? historyTarget : sidebar.history;
  function closeConversationNavigation() {
    historyDialog.current?.close();
    sidebar.close();
  }
  const [creating, setCreating] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [goals, setGoals] = useState<Record<string, GoalDTO>>({});
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [recentGoals, setRecentGoals] = useState<GoalListItem[]>([]);
  const [preview, setPreview] = useState<PreviewSelection | null>(null);
  const [pane, setPane] = useState<"chat" | "preview">("chat");
  const [draftRequest, setDraftRequest] = useState<{ text: string } | null>(null);
  const [chip, setChip] = useState("");
  const [error, setError] = useState("");
  const [threadKey, setThreadKey] = useState(0);
  const [hire, setHire] = useState<HireSuggestion | null>(null);
  const [editingHead, setEditingHead] = useState(false);
  const [thinkingThread, setThinkingThread] = useState<string | null>(null);
  // "Give a task" on the Team page opens home with "@Name " ready in the input.
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  // Filled in once: later chats start empty, and the name leaves the address so a reload doesn't repeat it.
  const [ask, setAsk] = useState(() => params.get("ask") ?? "");
  useEffect(() => {
    if (params.has("ask")) router.replace(pathname);
  }, [params, router, pathname]);

  const convPath = wsPath("/conversations");
  const newChat = useCallback(async (keepAsk = false) => {
    if (!keepAsk) setAsk("");
    setDraftRequest(null);
    setCreating(true);
    setError("");
    try {
      const { id } = await api<{ id: string }>(convPath, { method: "POST" });
      setActiveId(id);
      setGoals({});
      setChip("");
      setRefreshKey((k) => k + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCreating(false);
    }
  }, [convPath, setAsk, setDraftRequest, setActiveId, setGoals, setChip, setRefreshKey]);

  // Open the latest conversation, or start one.
  useEffect(() => {
    api<{ conversations: { id: string }[] }>(convPath).then(
      (r) => {
        if (r.conversations[0]) setActiveId(r.conversations[0].id);
        else if (editable) newChat(true);
      },
      (e) => setError((e as Error).message),
    );
  }, [convPath, editable, newChat]);
  const projectsPath = wsPath("/projects?overview=1");
  const goalsPath = wsPath("/goals");
  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      api<{ projects: ProjectSummary[] }>(projectsPath).then((r) => { if (!cancelled) setProjects(r.projects); }, () => {});
      api<{ goals: GoalListItem[] }>(goalsPath).then((r) => { if (!cancelled) setRecentGoals(r.goals ?? []); }, () => {});
    };
    refresh();
    const timer = setInterval(() => { if (document.visibilityState === "visible") refresh(); }, 15000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [projectsPath, goalsPath, refreshKey]);

  const onStatus = useCallback((g: GoalDTO) => setGoals((prev) => ({ ...prev, [g.id]: g })), [setGoals]);
  const running = Object.values(goals).find((g) => isActive(g.status));
  const workingIds = [...new Set(Object.values(goals).flatMap((g) => (isActive(g.status) ? g.working : [])))];
  const stop = running && editable ? { label: "Stop", onClick: () => api(wsPath(`/goals/${running.id}/cancel`), { method: "POST" }).catch((e) => setError((e as Error).message)) } : null;
  const doneCount = running ? running.tasks.filter((t) => t.status === "done").length : 0;
  const project = chip === "__new__" ? { kind: "new" } : chip ? { kind: "existing", id: chip } : { kind: "none" };
  const headReady = !!head && isReady(head, snapshot.connections);
  const name = head?.name ?? "Nova";
  const currentThread = `${activeId}:${threadKey}`;
  const thinking = thinkingThread === currentThread;
  const base = `/w/${snapshot.workspace.slug}`;
  const previewProject = projects.find((p) => p.id === chip) ?? projects.find((p) => p.id === running?.projectId) ?? projects[0];
  const previewVersion = preview ? Object.values(goals).filter((g) => g.projectId === preview.projectId).flatMap((g) => g.edits.filter((e) => e.status === "applied").map((e) => e.id)).join(":") : "";
  function openPreview(selection: PreviewSelection) { setPreview(selection); setPane("preview"); }
  function requestChanges(selection: PreviewSelection) {
    setChip(selection.projectId); setPane("chat");
    setDraftRequest({ text: `Please update ${selection.path ? `${selection.path} in ` : ""}${selection.title}: ` });
  }

  return (
    <ResultPreviewContext value={{ open: openPreview, requestChanges }}>
    <div className="chat-home studio-chat-workspace" data-preview={!!preview} data-pane={pane}>
      {conversationTarget && createPortal(
        <ConversationList
          activeId={activeId}
          editable={editable}
          creating={creating}
          onOpen={(id) => {
            if (id !== activeId) {
              setAsk("");
              setDraftRequest(null);
              setActiveId(id);
              setGoals({});
              setChip("");
            }
            closeConversationNavigation();
          }}
          onNew={() => { void newChat(); closeConversationNavigation(); }}
          refreshKey={refreshKey}
          onDeleted={(id, rest) => {
            if (id !== activeId) return;
            setGoals({});
            setAsk("");
            setDraftRequest(null);
            setChip("");
            if (rest[0]) setActiveId(rest[0].id);
            else if (editable) void newChat();
            else setActiveId(null);
          }}
        />, conversationTarget,
      )}
      <dialog
        ref={historyDialog}
        id="workspace-chat-history"
        className="chat-history-dialog"
        aria-labelledby="workspace-chat-history-title"
        onClose={() => {
          setHistoryOpen(false);
          historyButton.current?.focus({ preventScroll: true });
        }}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      >
        <div className="chat-history-surface">
          <header>
            <h2 id="workspace-chat-history-title">Chat history</h2>
            <button type="button" className="workspace-icon-button" aria-label="Close chat history" onClick={() => historyDialog.current?.close()}><X size={20} aria-hidden="true" /></button>
          </header>
          <div ref={setHistoryTarget} className="chat-history-list-slot" />
        </div>
      </dialog>
      {preview && <div className="studio-chat-tabs" role="group" aria-label="Chat workspace view"><button aria-pressed={pane === "chat"} onClick={() => setPane("chat")}><ChatCircle size={16} />Chat</button><button aria-pressed={pane === "preview"} onClick={() => setPane("preview")}><Eye size={16} />Preview</button></div>}
      <div className="studio-chat-columns">
      <section className="chat-panel" aria-label={`Chat with ${name}`}>
        <header className="chat-header" data-working={thinking || !!running}>
          <div className="chat-header-person">
            <span className="chat-header-avatar">{head ? <CompanionAvatar agent={head} identity={head.id} look={head.appearance} size={34} /> : <ChatCircle size={24} />}</span>
            <div><p className="text-sm font-semibold">{name}<span className="chat-header-role">Your team lead</span></p><p className="chat-header-status"><span data-ready={headReady} />{running ? "Working with your team" : thinking ? "Working on your message" : headReady ? "Ready to help" : "Let’s finish setup"}</p></div>
          </div>
          <div className="chat-header-actions">
            <button
              ref={historyButton}
              type="button"
              className="chat-history-trigger"
              aria-label="Chat history"
              aria-haspopup="dialog"
              aria-controls="workspace-chat-history"
              aria-expanded={historyOpen}
              onClick={() => {
                historyDialog.current?.showModal();
                setHistoryOpen(true);
              }}
            ><ClockCounterClockwise size={17} aria-hidden="true" /><span>History</span></button>
            {previewProject && <button className="studio-preview-trigger" aria-label="Preview" onClick={() => openPreview({ projectId: previewProject.id, title: previewProject.name, path: previewProject.overview?.cover?.path })}><Eye size={17} /><span>Preview</span></button>}
            <details className="chat-team-menu">
              <summary aria-label="Your team"><UsersThree size={18} /><span>Your team</span><CaretDown size={12} /></summary>
              <div className="chat-team-popover"><p className="mb-3 text-sm font-semibold">The people behind your ideas</p><TeamStrip workingIds={workingIds} /></div>
            </details>
            <button className="workspace-icon-button" onClick={() => setShowHelp((v) => !v)} aria-label="How chat works" aria-expanded={showHelp}><Question size={21} /></button>
          </div>
        </header>
        <ContinueWorking projects={projects} goals={recentGoals} />
        {showHelp && <div className="chat-help"><p><strong>Start with a message.</strong> Ask a question or describe what you want to make. {name} brings in your team when needed and shows you a plan to approve before work starts.</p><Link href={`${base}/team`}>Meet your team<ArrowUpRight size={14} /></Link></div>}
        {running && (
          <div className="ct-team-status">
            <div className="ct-team-live" role="status">
              <WorkingIndicator />
              <div><strong>{running.status === "planning" ? "Planning the work" : "Your team is working"}</strong>
                <span>{running.status === "planning" ? `${name} is putting together the steps.` : running.tasks.length ? `${doneCount} of ${running.tasks.length} tasks complete` : "Getting started"}</span>
              </div>
            </div>
            {running.status !== "planning" && running.tasks.length > 0 && <progress value={doneCount} max={running.tasks.length} aria-label="Team tasks complete" />}
            {stop && running.status !== "planning" && <button type="button" className="ct-team-stop" onClick={stop.onClick}>Stop work</button>}
          </div>
        )}
        {error && <p role="alert" className="bg-[#fde8e6] px-4 py-2 text-sm text-[#7a1b12]">{error}</p>}
        <div className="chat-body">
          <SetupCard onChooseModel={() => head && setEditingHead(true)} />
          {activeId && (
            <ChatThread
              key={`${activeId}:${threadKey}`}
              initialDraft={ask}
              draftRequest={draftRequest}
              attachmentsPath={wsPath("/attachments")}
              fill
              hideMeta
              // When Nova finishes a reply, the chat list picks up the new title.
              onThinking={(busy) => { setThinkingThread((current) => busy ? currentThread : current === currentThread ? null : current); if (!busy) setRefreshKey((k) => k + 1); }}
              path={`${convPath}/${activeId}`}
              postPath={`${convPath}/${activeId}/messages`}
              extraBody={() => ({ project })}
              name={name}
              avatar={head && <CompanionAvatar agent={head} identity={head.id} look={head.appearance} size={25} framed={false} />}
              teamWorking={!!running}
              inputLabel={`Message ${head?.name ?? "Nova"}`}
              logLabel={`Chat with ${head?.name ?? "Nova"}`}
              placeholder={`Message ${name}… what would you like to work on?`}
              emptyText="What should the team work on today?"
              welcome={{
                greeting: "Your AI workspace",
                scene: <WorkspaceCast agents={cast} still={snapshot.preferences.reducedMotion || snapshot.preferences.calmMode} />,
                title: "What would you like to create?",
                description: `I’m ${name}, your AI team lead. Tell me what you have in mind, and we’ll take it from there.`,
              }}
              disabledHint={editable ? "Finish the setup above to start chatting." : "You have view-only access. Ask your workspace owner for permission to chat."}
              composerTools={
                <label className="chat-project-picker cc-project" data-project-selected={!!chip}>
                  <FolderSimple size={17} weight={chip ? "fill" : "regular"} aria-hidden="true" />
                  <span className="cc-project-label" aria-hidden="true">{chip === "__new__" ? "New project" : projects.find((p) => p.id === chip)?.name ?? (chip ? "Selected project" : "Add project")}</span>
                  <CaretDown size={12} weight="bold" aria-hidden="true" />
                  <select value={chip} onChange={(e) => setChip(e.target.value)} aria-label="Working on">
                    <option value="">No project</option>
                    <option value="__new__">New project</option>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </label>
              }
              examples={EXAMPLES}
              canSend={editable && headReady}
              goalStop={stop && running?.status !== "planning" ? stop : null}
              renderExtra={(m) =>
                m.goalId ? (
                  <GoalCard goalId={m.goalId} onStatus={onStatus} />
                ) : m.planBlocked ? (
                  <p className="mt-2 text-xs text-muted">{m.planBlocked === "busy" ? "The team was busy when you asked, so this wasn't planned yet. Press Plan it once they finish." : `This wasn't planned: ${m.planBlocked}`}</p>
                ) : null
              }
              suggestions={{
                // Planned from its message, so the plan card appears right here in the chat.
                onPlan: async (goal, _newProject, messageId) => {
                  await api(`${convPath}/${activeId}/messages/${messageId}/plan`, { method: "POST", body: { text: goal } });
                  setAsk("");
                  setThreadKey((k) => k + 1);
                },
                onHire: setHire,
              }}
            />
          )}
          {!activeId && !error && <div className="chat-loading" aria-busy={editable} aria-label={editable ? "Opening your chat" : "No conversations yet"}>{editable ? "Opening your chat…" : "Your team’s conversations will appear here."}</div>}

        </div>
      </section>
      {preview && <aside className="studio-chat-preview"><ProjectPreview key={`${preview.projectId}:${preview.path ?? ""}`} selection={preview} version={previewVersion} onClose={() => { setPreview(null); setPane("chat"); }} onRequestChanges={editable ? (path) => requestChanges({ ...preview, path }) : undefined} /></aside>}
      </div>
      {editingHead && head && (
        <CompanionForm
          agent={head}
          preset={null}
          onClose={() => setEditingHead(false)}
          onSaved={async () => {
            setEditingHead(false);
            await reload();
          }}
        />
      )}
      {hire && (
        <CompanionForm
          agent={null}
          preset={hire}
          onClose={() => setHire(null)}
          onSaved={async () => {
            setHire(null);
            await reload();
          }}
        />
      )}
    </div>
    </ResultPreviewContext>
  );
}
