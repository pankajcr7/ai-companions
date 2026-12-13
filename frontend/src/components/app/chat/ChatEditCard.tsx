"use client";

import { useState } from "react";
import { FileCode, GitDiff } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import type { ChatEditDTO } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { EditReview } from "../goals/EditReview";
import "./chat-agent-results.css";

const STATUS: Record<ChatEditDTO["status"], string> = { pending: "Waiting for you", applied: "Applied", rejected: "Skipped", stale: "Out of date: the file changed" };

/** A file change a companion suggested in chat: nothing changes until the owner presses Apply. */
export function ChatEditCard({ edits, canDecide, onChanged }: { edits: ChatEditDTO[]; canDecide: boolean; onChanged: () => void }) {
  const { wsPath } = useWorkspace();
  const [reviewing, setReviewing] = useState<ChatEditDTO | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  if (!edits.length) return null;
  async function decide(e: ChatEditDTO, action: "apply" | "skip") {
    if (busy) return;
    setBusy(e.id);
    setError("");
    try {
      await api(wsPath(`/chat-edits/${e.id}/${action}`), { method: "POST" });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
      onChanged();
    }
  }
  return (
    <div role="group" aria-label="Suggested changes" className="ar-edit-box">
      <div className="ar-edit-top"><span className="ar-symbol"><GitDiff size={17} aria-hidden="true" /></span><div><span className="ar-kicker">FILE REVIEW</span><strong>Suggested changes</strong></div></div>
      {edits.map((e) => (
        <div key={e.id} className="ar-chat-edit-line">
          <FileCode size={17} aria-hidden="true" /><div><strong>{e.path}</strong><small>{STATUS[e.status]}</small></div>
          <span className="ar-task-actions">
            <button type="button" onClick={() => setReviewing(e)} className="ar-btn">Review</button>
            {canDecide && e.status === "pending" && <>
              <button type="button" disabled={!!busy} onClick={() => decide(e, "apply")} className="ar-btn ar-primary">Apply</button>
              <button type="button" disabled={!!busy} onClick={() => decide(e, "skip")} className="ar-btn">Skip</button>
            </>}
          </span>
        </div>
      ))}
      {error && <p role="alert" className="ar-error">{error}</p>}
      {reviewing && <EditReview url={wsPath(`/chat-edits/${reviewing.id}`)} edit={reviewing} onClose={() => setReviewing(null)} />}
    </div>
  );
}
