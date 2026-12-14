"use client";

import { ReviewLine } from "./ReviewLine";
import { ToolActivity } from "../chat/ToolActivity";
import { AttachmentList } from "../chat/AttachmentList";
import { useId, useState } from "react";
import { CaretDown, FileCode, ThumbsDown, ThumbsUp } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { DELIVERABLE_LABEL, RATING_REASONS, type EditDTO, type TaskDTO } from "@/lib/goals";
import { useWorkspace } from "@/lib/workspace";
import { CompanionAvatar } from "../CompanionAvatar";
import { CopyButton } from "../chat/CopyButton";
import { RichText } from "../chat/RichText";
import { EditReview } from "./EditReview";
import "../chat/chat-agent-results.css";

const LABEL: Record<TaskDTO["status"], string> = { pending: "Waiting", running: "Working...", done: "Done", failed: "Failed", skipped: "Skipped", interrupted: "Interrupted" };
const EDIT_LABEL: Record<EditDTO["status"], string> = { pending: "waiting for you", applied: "applied", rejected: "rejected", stale: "out of date" };

export function TaskCard({ task, edits, goalPath, editable, onChanged }: { task: TaskDTO; edits: EditDTO[]; goalPath: string; editable: boolean; onChanged: () => Promise<unknown> }) {
  const { snapshot } = useWorkspace();
  const agent = snapshot.agents.find((a) => a.id === task.agentId);
  const resultId = useId();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<EditDTO | null>(null);
  const [busy, setBusy] = useState(false);

  // One request at a time: a double click must not apply a change twice.
  async function run(fn: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    }
    await onChanged().catch(() => {});
    setBusy(false);
  }
  const rate = (rating: 1 | -1, reason?: string) => run(() => api(`${goalPath}/tasks/${task.id}/rating`, { method: "POST", body: { rating, reason } }));

  return (
    <article className="ar-task-detail" aria-label={`Task: ${task.title}`}>
      <div className="ar-task-top">
        {agent && <CompanionAvatar identity={agent.id} look={agent.appearance} agent={agent} size={28} />}
        <div>
          <p>{task.title}</p>
          <small>
            {task.agentName} · {LABEL[task.status]}
            {task.deliverableKind && ` · ${DELIVERABLE_LABEL[task.deliverableKind]}`}
            {task.verdict ? (task.verdict === "meets" ? " · Meets criteria" : " · Needs your eyes") : ""}
          </small>
          <ReviewLine review={task.review} />
        </div>
        {task.result && (
          <button type="button" aria-expanded={open} aria-controls={open ? resultId : undefined} onClick={() => setOpen((o) => !o)} className="ar-btn">
            {open ? "Hide result" : "Show result"}<CaretDown size={13} aria-hidden="true" />
          </button>
        )}
      </div>
      {task.verdictNote && <p className="ar-task-note">{task.verdictNote}</p>}
      {task.error && <p className="ar-error">{task.error}</p>}
      <AttachmentList items={task.media ?? []} canSave={editable} />
      {open && task.result && (
        <div className="ar-task-output" id={resultId}>
          <span className="ar-kicker">TASK RESULT</span>
          <RichText text={task.result} />
          <div className="ar-task-copy">
            <CopyButton text={task.result} label="Copy result" />
          </div>
        </div>
      )}
      <ToolActivity uses={task.toolUses ?? []} />
      {!task.toolUses?.length && task.filesRead.length > 0 && <p className="ar-task-note">Read: {task.filesRead.map((f) => f.path).join(", ")}</p>}
      {edits.length > 0 && (
        <ul className="ar-task-edit-list" aria-label="Proposed changes">
          {edits.map((e) => (
            <li key={e.id}>
              <FileCode size={15} aria-hidden="true" />
              <div><strong>{e.path}</strong><small>{e.baseRevision === 0 ? "New file" : "Changed"} · {EDIT_LABEL[e.status]}</small>{e.reason && <p className="ar-error">{e.reason}</p>}</div>
              <span className="ar-task-actions">
                <button type="button" onClick={() => setViewing(e)} className="ar-btn">View changes</button>
                {editable && e.status === "pending" && <>
                  <button type="button" onClick={() => run(() => api(`${goalPath}/edits/${e.id}/apply`, { method: "POST" }))} disabled={busy} className="ar-btn ar-primary">Apply</button>
                  <button type="button" onClick={() => run(() => api(`${goalPath}/edits/${e.id}/reject`, { method: "POST" }))} disabled={busy} className="ar-btn">Reject</button>
                </>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {editable && (task.status === "failed" || task.status === "interrupted") && (
        <div className="ar-task-actions"><button type="button" disabled={busy} onClick={() => run(() => api(`${goalPath}/tasks/${task.id}/retry`, { method: "POST" }))} className="ar-btn">Retry task</button></div>
      )}
      {editable && task.status === "done" && (
        <div className="ar-rating" role="group" aria-label="Rate this result">
          <button type="button" disabled={busy} aria-pressed={task.rating === 1} aria-label="Good result" onClick={() => rate(1)} className="ar-btn"><ThumbsUp size={14} aria-hidden="true" /></button>
          <button type="button" disabled={busy} aria-pressed={task.rating === -1} aria-label="Poor result" onClick={() => rate(-1)} className="ar-btn"><ThumbsDown size={14} aria-hidden="true" /></button>
          {task.rating === -1 &&
            RATING_REASONS.map((r) => (
              <button key={r} type="button" disabled={busy} aria-pressed={task.ratingReason === r} onClick={() => rate(-1, r)} className="ar-btn">{r}</button>
            ))}
        </div>
      )}
      {error && <p role="alert" className="ar-error">{error}</p>}
      {viewing && <EditReview url={`${goalPath}/edits/${viewing.id}`} edit={viewing} onClose={() => setViewing(null)} />}
    </article>
  );
}
