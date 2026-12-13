"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowSquareOut, CaretDown, DownloadSimple, Eye, FileText, FolderSimple, PencilLine } from "@phosphor-icons/react";
import type { GoalDTO } from "@/lib/goals";
import { outputKind } from "@/lib/studio";
import { canEdit } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { ProjectCover } from "../files/ProjectCover";
import { OutputDialog, useResultPreview, type PreviewSelection } from "../files/ProjectPreview";
import "../chat/chat-agent-results.css";

/** Real saved outputs, with preview, download, and a follow-up back to the conversation. */
export function FilesCreated({ goal }: { goal: GoalDTO }) {
  const { snapshot, wsPath } = useWorkspace();
  const context = useResultPreview();
  const [preview, setPreview] = useState<PreviewSelection | null>(null);
  const files = [...new Map(goal.edits.filter((e) => e.status === "applied").map((e) => [e.path, e])).values()];
  if (!goal.projectId || !files.length) return null;
  const pid = goal.projectId;
  const primary = files.find((e) => /(^|\/)index\.html?$/i.test(e.path)) ?? files.find((e) => ["website", "image", "document"].includes(outputKind(e.path))) ?? files[0];
  const title = goal.projectName ?? "Project";
  const selection = (path = primary.path, exact = false) => ({ projectId: pid, title, path, exact });
  const open = (path?: string, exact = false) => context ? context.open(selection(path, exact)) : setPreview(selection(path, exact));
  const base = wsPath(`/projects/${pid}`);
  return <section aria-label="Files created" className="ar-delivery chat-result-reveal">
    <div className="ar-delivery-grid">
      <button type="button" className="ar-delivery-cover" aria-label={`Preview ${primary.path}`} onClick={() => open()}>
        <ProjectCover projectId={pid} title={title} cover={{ path: primary.path, revision: primary.baseRevision + 1, kind: outputKind(primary.path) }} />
      </button>
      <div className="ar-delivery-copy">
        <span className="ar-kicker">{goal.status === "done" ? "DELIVERED BY YOUR TEAM" : "SAVED SO FAR"}</span>
        <h3>{title}</h3>
        <p>{files.length} saved {files.length === 1 ? "file" : "files"} · {primary.path}</p>
        <div className="ar-delivery-actions">
          <button type="button" onClick={() => open()} className="ar-btn ar-primary"><Eye size={16} aria-hidden="true" />Preview</button>
          <a href={`${base}/download.zip`} className="ar-btn"><DownloadSimple size={16} aria-hidden="true" />Download ZIP</a>
          {canEdit(snapshot.role) && (context
            ? <button type="button" className="ar-btn" onClick={() => context.requestChanges(selection())}><PencilLine size={15} aria-hidden="true" />Request changes</button>
            : <Link href={`/w/${snapshot.workspace.slug}/goals/${goal.id}?change=${encodeURIComponent(`Please update ${primary.path}: `)}#goal-followup`} className="ar-btn"><PencilLine size={15} aria-hidden="true" />Request changes</Link>)}
        </div>
      </div>
    </div>
    <details className="ar-files">
      <summary><FolderSimple size={15} aria-hidden="true" />Files created · {files.length}<CaretDown size={15} aria-hidden="true" /></summary>
      <ul>{files.map((file) => <li key={file.id}>
        <FileText size={15} aria-hidden="true" /><span title={file.path}>{file.path}</span>
        <div className="ar-file-actions">
          <button type="button" onClick={() => open(file.path, true)} aria-label={`Preview ${file.path}`}>Preview</button>
          <Link href={`/w/${snapshot.workspace.slug}/projects/${pid}?open=${encodeURIComponent(file.path)}`}>View</Link>
          <a href={`${base}/download?path=${encodeURIComponent(file.path)}`}>Download</a>
        </div>
      </li>)}</ul>
    </details>
    <div className="ar-delivery-footer"><Link href={`/w/${snapshot.workspace.slug}/projects/${pid}`} className="ar-open-project">Open project<ArrowSquareOut size={14} aria-hidden="true" /></Link></div>
    {preview && <OutputDialog selection={preview} onClose={() => setPreview(null)} />}
  </section>;
}
