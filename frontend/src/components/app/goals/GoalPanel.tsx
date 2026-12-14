"use client";

import { GoalCompletion } from "./GoalCompletion";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ListChecks } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { isActive, planBody, STATUS_LABEL, type DraftTask, type GoalDTO } from "@/lib/goals";
import { GoalOutputs } from "./GoalOutputs";
import { canEdit } from "@/lib/types";
import { goalAsMarkdown } from "@/lib/rich";
import type { HireSuggestion } from "@/lib/suggest";
import { useWorkspace } from "@/lib/workspace";
import { CopyButton } from "../chat/CopyButton";
import { RichText } from "../chat/RichText";
import { FilesCreated } from "./FilesCreated";
import { GoalChat } from "./GoalChat";
import { PlanEditor } from "./PlanEditor";
import { TaskCard } from "./TaskCard";
import { WorkingIndicator } from "../chat/WorkingIndicator";
import "./goal-workroom.css";

export function GoalPanel({ goalId, onClose, onWorking, onOpenGoal, onHire }: { goalId: string; onClose: () => void; onWorking: (ids: string[]) => void; onOpenGoal: (id: string) => void; onHire?: (hire: HireSuggestion) => void }) {
  const { snapshot, wsPath } = useWorkspace();
  const [goal, setGoal] = useState<GoalDTO | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const editable = canEdit(snapshot.role);
  const path = wsPath(`/goals/${goalId}`);

  const load = useCallback(() => api<{ goal: GoalDTO }>(path).then((r) => setGoal(r.goal)), [path]);
  useEffect(() => {
    load().catch((e) => setError((e as Error).message));
  }, [load]);
  // Poll while Nova or the companions are working.
  const active = !goal || isActive(goal.status);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => load().catch(() => {}), 1500);
    return () => clearInterval(t);
  }, [active, load]);
  const working = (goal?.working ?? []).join(",");
  useEffect(() => {
    onWorking(working ? working.split(",") : []);
  }, [working, onWorking]);
  useEffect(() => () => onWorking([]), [onWorking]);

  async function act(fn: () => Promise<unknown>) {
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
  const start = (tasks: DraftTask[], projectName?: string, brief?: string | null) =>
    act(async () => {
      await api(`${path}/plan`, { method: "PUT", body: planBody(goal, tasks, projectName, brief) });
      await api(`${path}/start`, { method: "POST" });
    });
  const cancel = () => act(() => api(`${path}/cancel`, { method: "POST" }));
  const tokens = goal ? goal.inputTokens + goal.outputTokens : 0;

  const completed = goal?.tasks.filter((task) => task.status === "done").length ?? 0;
  return (
    <aside aria-label="Team task" className="gw-room">
      <div className="gw-nav">
        <button aria-label="Back to chat" onClick={onClose}><ArrowLeft size={17} aria-hidden="true" /> Back to chat</button>
        <span><ListChecks size={17} aria-hidden="true" /> Team task</span>
      </div>
      <header className="gw-header">
        <p>{goal?.projectName || "WORKSPACE"}</p>
        <h1>{goal?.text ?? (error ? "Couldn’t open this task" : "Loading task…")}</h1>
        {goal?.parent && <button onClick={() => onOpenGoal(goal.parent!.id)} className="gw-parent">Continues: {goal.parent.text}</button>}
        {goal && <div className="gw-header-meta">
          <span role="status" className="gw-status" data-status={goal.status}>
            {isActive(goal.status) && <WorkingIndicator />}
            {STATUS_LABEL[goal.status]}
          </span>
          {goal.tasks.length > 0 && goal.status !== "awaiting_approval" && <span>{completed} of {goal.tasks.length} tasks complete</span>}
          {tokens > 0 && <span>{tokens.toLocaleString()} tokens</span>}
        </div>}
      </header>
      {goal && <GoalCompletion status={goal.status} />}
      {goal && <GoalOutputs goal={goal} />}
      {error && <p role="alert" className="mt-3 text-sm text-[#b42318]">{error}</p>}
      {goal?.error && <p className="mt-3 rounded-[10px] bg-[#fde8e6] px-3 py-2 text-sm text-[#7a1b12]">{goal.error}</p>}
      {goal?.status === "planning" && <p className="gw-planning">Your team lead is putting together a plan you can review before work starts.</p>}
      {goal?.status === "awaiting_approval" && <PlanEditor goal={goal} editable={editable} busy={busy} onStart={start} onCancel={cancel} />}
      {goal?.summary && (
        <section className="gw-summary" aria-label="Nova's summary">
          <div className="gw-summary-title">
            <h3 className="text-sm font-semibold">Nova&apos;s summary</h3>
            <div className="flex gap-1">
              <CopyButton text={goal.summary} label="Copy summary" />
              <CopyButton text={goalAsMarkdown(goal)} label="Copy all results" />
            </div>
          </div>
          <div className="mt-1">
            <RichText text={goal.summary} />
          </div>
        </section>
      )}
      {goal && <FilesCreated goal={goal} />}
      {goal && goal.status !== "awaiting_approval" && goal.status !== "planning" && goal.tasks.length > 0 &&
        <section className="gw-tasks" aria-label="Companion tasks">
          <h2>Companion tasks</h2>
          {goal.tasks.map((t) => <TaskCard key={t.id} task={t} edits={goal.edits.filter((e) => e.taskId === t.id)} goalPath={path} editable={editable} onChanged={load} />)}
        </section>}
      {goal && ["running", "reviewing", "done", "failed", "cancelled"].includes(goal.status) && (
        <GoalChat goalId={goal.id} goalPath={path} canSend={editable} projectId={goal.projectId} onOpenGoal={onOpenGoal} onHire={onHire} />
      )}
      {editable && goal?.status === "failed" && goal.tasks.length === 0 && (
        <button disabled={busy} onClick={() => act(() => api(`${path}/replan`, { method: "POST" }))} className="btn-dark mt-4 rounded-[10px] px-4 py-2 text-sm font-semibold">Try again</button>
      )}
      {editable && goal && isActive(goal.status) && (
        <button disabled={busy} onClick={cancel} className="btn-light mt-4 rounded-[10px] px-4 py-2 text-sm font-semibold">Cancel goal</button>
      )}
    </aside>
  );
}
