"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { ArrowUpRight, CaretDown, Check, ClipboardText, Clock, FolderSimple, ListChecks, Pause, WarningCircle } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { DELIVERABLE_LABEL, isActive, pendingChanges, planBody, planSentence, type DraftTask, type GoalDTO } from "@/lib/goals";
import { GoalOutputs } from "./GoalOutputs";
import { goalAsMarkdown } from "@/lib/rich";
import { canEdit } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { CompanionAvatar } from "../CompanionAvatar";
import { CopyButton } from "../chat/CopyButton";
import { RichText } from "../chat/RichText";
import { WorkingIndicator } from "../chat/WorkingIndicator";
import { FilesCreated } from "./FilesCreated";
import { PlanEditor } from "./PlanEditor";
import { ReviewLine } from "./ReviewLine";
import { TaskCard } from "./TaskCard";
import { GoalCompletion } from "./GoalCompletion";
import "../chat/chat-agent-results.css";

const runStatus = {
  planning: "Planning", awaiting_approval: "Needs approval", running: "In progress", reviewing: "Final review",
  done: "Done", failed: "Needs attention", cancelled: "Stopped",
} as const;
const taskState = {
  pending: ["Queued", Clock], running: ["Working", Clock], done: ["Complete", Check],
  failed: ["Needs attention", WarningCircle], skipped: ["Not started", Pause], interrupted: ["Interrupted", Pause],
} as const;

/** The live run and its real deliverables stay within the conversation that started it. */
export function GoalCard({ goalId, onStatus }: { goalId: string; onStatus?: (goal: GoalDTO) => void }) {
  const { snapshot, wsPath } = useWorkspace();
  const id = useId();
  const [goal, setGoal] = useState<GoalDTO | null>(null);
  const [changing, setChanging] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const editable = canEdit(snapshot.role);
  const path = wsPath(`/goals/${goalId}`);

  const load = useCallback(
    () =>
      api<{ goal: GoalDTO }>(path).then((r) => {
        setGoal(r.goal);
        onStatus?.(r.goal);
      }),
    [path, onStatus],
  );
  useEffect(() => {
    load().catch((e) => setError((e as Error).message));
  }, [load]);
  const active = !goal || isActive(goal.status);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => load().catch(() => {}), 1500);
    return () => clearInterval(t);
  }, [active, load]);

  async function act(fn: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      await load().catch(() => {});
      setBusy(false);
    }
  }
  const start = (tasks?: DraftTask[], projectName?: string, brief?: string | null) =>
    act(async () => {
      if (tasks) await api(`${path}/plan`, { method: "PUT", body: planBody(goal, tasks, projectName, brief) });
      await api(`${path}/start`, { method: "POST" });
      setChanging(false);
    });

  if (!goal) return <div className="ar-run ar-run-body">
    {error ? <div className="ar-run-alert" role="alert"><p className="ar-error">{error}</p><button type="button" className="ar-btn" onClick={() => {
      setError(""); void load().catch(e => setError((e as Error).message));
    }}>Try again</button></div> : <p aria-busy="true" className="ar-task-note">Loading the team run…</p>}
  </div>;
  const done = goal.tasks.filter((t) => t.status === "done").length;
  const waiting = pendingChanges(goal);
  const StatusIcon = goal.status === "done" ? Check : goal.status === "failed" ? WarningCircle : goal.status === "cancelled" ? Pause : ClipboardText;
  const timeline = ["running", "reviewing", "done", "failed", "cancelled"].includes(goal.status) && goal.tasks.length > 0 ? (
    <section key="steps" className="ar-run-timeline" aria-label="Team timeline">
      <div className="ar-run-progress">
        <div className="ar-section-heading"><h3>Team timeline</h3><p>{done} of {goal.tasks.length} complete</p></div>
        <div className="ar-progress-track" role="progressbar" aria-label="Completed tasks" aria-valuemin={0} aria-valuemax={goal.tasks.length} aria-valuenow={done} aria-valuetext={`${done} of ${goal.tasks.length} tasks completed`}><span style={{ transform: `scaleX(${done / goal.tasks.length})` }} /></div>
      </div>
      <ol className="ar-milestones">
        {goal.tasks.map((task) => {
          const agent = snapshot.agents.find((a) => a.id === task.agentId);
          const [label, TaskIcon] = taskState[task.status];
          const expanded = open === task.id;
          const detail = `${id}-task-${task.id}`;
          return <li key={task.id} className="ar-milestone" data-status={task.status}>
            <div className="ar-milestone-body">
              <button type="button" onClick={() => setOpen(expanded ? null : task.id)} aria-expanded={expanded}
                aria-controls={expanded ? detail : undefined} className="ar-milestone-trigger">
                {agent && <CompanionAvatar identity={agent.id} look={agent.appearance} agent={agent} size={30} />}
                <span className="ar-milestone-copy">
                  <strong>{task.title}</strong><small>{[task.agentName, task.deliverableKind && DELIVERABLE_LABEL[task.deliverableKind], task.deliverable].filter(Boolean).join(" · ")}</small>
                </span>
                <span className="ar-task-state"><TaskIcon size={13} aria-hidden="true" />{label}</span>
                <CaretDown size={14} aria-hidden="true" />
              </button>
              {task.review && !expanded && <div className="ar-milestone-review"><ReviewLine review={task.review} /></div>}
              {expanded && <div id={detail} className="ar-milestone-detail"><TaskCard task={task} edits={goal.edits.filter((e) => e.taskId === task.id)} goalPath={path} editable={editable} onChanged={load} /></div>}
            </div>
          </li>;
        })}
      </ol>
    </section>
  ) : null;
  const outputs = (goal.summary || (goal.projectId && goal.edits.some(edit => edit.status === "applied"))) ? (
    <section key="outputs" className="ar-result-stack" aria-label="Results">
      <FilesCreated goal={goal} />
      {goal.summary && <div className="ar-run-summary">
        <div className="ar-section-heading"><h3>Nova&apos;s summary</h3><CopyButton text={goalAsMarkdown(goal)} label="Copy all results" /></div>
        <RichText text={goal.summary} />
      </div>}
    </section>
  ) : null;

  return (
    <div role="group" aria-label={`Goal: ${goal.text}`} data-status={goal.status} data-working={isActive(goal.status)} className="ar-run">
      <header className="ar-run-header">
        <div className="ar-run-strap">
          <span className="ar-kicker"><ListChecks size={16} aria-hidden="true" /> TEAM RUN</span>
          <span className="ar-run-pill">{isActive(goal.status) ? <WorkingIndicator /> : <StatusIcon size={13} weight="bold" aria-hidden="true" />}{runStatus[goal.status]}</span>
        </div>
        <p className="ar-run-title">{goal.text}</p>
        {goal.newProject && goal.projectName && <p className="ar-run-project"><FolderSimple size={15} aria-hidden="true" />New project: {goal.projectName}</p>}
        <GoalOutputs goal={goal} />
      </header>

      <div className="ar-run-body">
        <GoalCompletion status={goal.status} />
        {goal.status === "planning" && <p className="ar-task-note">Nova is making a plan...</p>}
        {goal.status === "awaiting_approval" && !changing && <section className="ar-run-timeline" aria-label="Plan to review">
          <div className="ar-section-heading"><h3>Here&apos;s the plan</h3><p className="ar-task-note">Approve it before work starts.</p></div>
          <ol className="ar-milestones">
            {goal.tasks.map((task) => {
              const agent = snapshot.agents.find((a) => a.id === task.agentId);
              return <li key={task.id} className="ar-milestone"><div className="ar-milestone-body ar-milestone-trigger">
                {agent && <CompanionAvatar identity={agent.id} look={agent.appearance} agent={agent} size={30} />}
                <span className="ar-milestone-copy"><strong>{planSentence(task.agentName, task.title)}</strong><small>{[task.deliverableKind && DELIVERABLE_LABEL[task.deliverableKind], task.deliverable].filter(Boolean).join(" · ")}</small></span>
              </div></li>;
            })}
          </ol>
          {goal.brief && <DesignDirection text={goal.brief} />}
          {editable && <div className="ar-plan-actions">
            <button type="button" disabled={busy} onClick={() => start()} className="ar-btn ar-primary">Start</button>
            <button type="button" disabled={busy} onClick={() => setChanging(true)} className="ar-btn">Change</button>
            <button type="button" disabled={busy} onClick={() => act(() => api(`${path}/cancel`, { method: "POST" }))} className="ar-btn">Cancel</button>
          </div>}
        </section>}
        {goal.status === "awaiting_approval" && changing && <PlanEditor goal={goal} editable={editable} busy={busy} onStart={start} onCancel={() => setChanging(false)} />}
        {goal.status === "reviewing" && <p className="ar-task-note">Nova is reviewing the results</p>}
        {goal.status === "cancelled" && <p className="ar-task-note">Stopped. {done} {done === 1 ? "task" : "tasks"} finished.</p>}
        {goal.status === "failed" && <p className="ar-task-note">Work stopped · {done} of {goal.tasks.length} complete</p>}
        {goal.status === "done" ? [outputs, timeline] : [timeline, outputs]}
        {waiting.count > 0 && (
          <div className="ar-run-alert"><span>{waiting.count} suggested {waiting.count === 1 ? "change" : "changes"} waiting for you</span>
            <button type="button" onClick={() => setOpen(waiting.firstTaskId)} className="ar-btn">Review</button>
          </div>
        )}
        {goal.status === "cancelled" && editable && goal.tasks.some((t) => t.status === "done" || t.startedAt) && (
          <div className="ar-plan-actions"><button type="button" disabled={busy} onClick={() => act(() => api(`${path}/resume`, { method: "POST" }))} className="ar-btn ar-primary">Resume</button></div>
        )}
        {goal.status === "failed" && goal.tasks.length === 0 && editable && (
          <div className="ar-plan-actions"><button type="button" disabled={busy} onClick={() => act(() => api(`${path}/replan`, { method: "POST" }))} className="ar-btn ar-primary">Try again</button></div>
        )}
        {goal.error && <p className="ar-error">{goal.error}</p>}
        {error && <p role="alert" className="ar-error">{error}</p>}
      </div>
      <footer className="ar-run-footer"><Link href={`/w/${snapshot.workspace.slug}/goals/${goal.id}`}>Details <ArrowUpRight size={13} aria-hidden="true" /></Link></footer>
    </div>
  );
}

/** The design brief Nova wrote for visual work, shown on the plan before Start. */
function DesignDirection({ text }: { text: string }) {
  const [all, setAll] = useState(false);
  return (
    <div className="ar-note">
      <div className="ar-section-heading"><h3>Design direction</h3></div>
      <p className={`mt-1 whitespace-pre-wrap ${all ? "" : "line-clamp-4"}`}>{text}</p>
      {text.split("\n").length > 4 || text.length > 300 ? (
        <button type="button" onClick={() => setAll((a) => !a)} aria-expanded={all} className="mt-1 text-xs underline">{all ? "Show less" : "Show all"}</button>
      ) : null}
    </div>
  );
}
