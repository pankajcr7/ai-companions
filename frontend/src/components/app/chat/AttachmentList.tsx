"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, FileText, FolderSimplePlus, ImageSquare, X } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import type { ProjectSummary } from "@/lib/projects";
import type { AttachmentDTO } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import "./chat-attachments.css";

const size = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Files sent with a message: image thumbnails (click for full size) and file cards, each with Save to project. */
export function AttachmentList({ items, canSave }: { items: AttachmentDTO[]; canSave: boolean }) {
  const [viewing, setViewing] = useState<AttachmentDTO | null>(null);
  const [saving, setSaving] = useState<AttachmentDTO | null>(null);
  if (!items.length) return null;
  return (
    <div className="ca-list">
      {items.map((a) => {
        const details = `${size(a.size)}${a.pages ? ` · ${a.pages} page${a.pages === 1 ? "" : "s"}` : ""}${a.scanned ? " · scanned, no text" : ""}`;
        return a.kind === "image" ? (
          <figure key={a.id} className="ca-card ca-image">
            <button type="button" onClick={() => setViewing(a)} className="ca-image-open">
              {/* eslint-disable-next-line @next/next/no-img-element -- private uploads and local previews, not optimisable */}
              <img src={a.viewUrl} alt={a.name} loading="lazy" />
              <span className="ca-image-expand" aria-hidden="true"><ArrowUpRight size={16} /></span>
            </button>
            <figcaption className="ca-card-caption"><span title={a.name}>{a.name}</span><small>{details}</small></figcaption>
            {canSave && <button type="button" onClick={() => setSaving(a)} className="ca-save"><FolderSimplePlus size={15} aria-hidden="true" /> Save to project</button>}
          </figure>
        ) : (
          <div key={a.id} className="ca-card ca-file">
            <a href={a.url} target="_blank" rel="noreferrer" className="ca-file-open">
              <span className="ca-file-icon"><FileText size={17} aria-hidden="true" /></span>
              <span className="ca-card-caption"><span title={a.name}>{a.name}</span><small>{details}</small></span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            {canSave && <button type="button" onClick={() => setSaving(a)} className="ca-save"><FolderSimplePlus size={15} aria-hidden="true" /> Save to project</button>}
          </div>
        );
      })}
      {viewing && <ImageDialog item={viewing} onClose={() => setViewing(null)} />}
      {saving && <SaveDialog item={saving} onClose={() => setSaving(null)} />}
    </div>
  );
}

function ImageDialog({ item, onClose }: { item: AttachmentDTO; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} onClose={onClose} aria-label={item.name} className="ca-viewer">
      <header className="ca-viewer-head">
        <div><p><ImageSquare size={14} aria-hidden="true" /> IMAGE PREVIEW</p><h2 title={item.name}>{item.name}</h2></div>
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X size={19} aria-hidden="true" /></button>
      </header>
      <div className="ca-viewer-stage">
        {/* eslint-disable-next-line @next/next/no-img-element -- private uploads and local previews, not optimisable */}
        <img src={item.url} alt={item.name} />
      </div>
      <footer className="ca-viewer-foot">
        <span>{size(item.size)} · Original file</span>
        <a href={item.url} download={item.name}><ArrowDown size={16} aria-hidden="true" /> Download</a>
      </footer>
    </dialog>
  );
}

function SaveDialog({ item, onClose }: { item: AttachmentDTO; onClose: () => void }) {
  const { wsPath } = useWorkspace();
  const dialog = useRef<HTMLDialogElement>(null);
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [pid, setPid] = useState("");
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const listPath = wsPath("/projects");
  useEffect(() => {
    dialog.current?.showModal();
    api<{ projects: ProjectSummary[] }>(listPath).then(
      (r) => {
        setProjects(r.projects);
        setPid(r.projects[0]?.id ?? "");
      },
      (e: Error) => setError(e.message),
    );
  }, [listPath]);
  async function save() {
    setError("");
    try {
      const r = await api<{ path: string }>(wsPath(`/attachments/${item.id}/save`), { method: "POST", body: { projectId: pid } });
      setDone(`Saved as ${r.path}`);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="save-att-title" className="m-auto w-[min(420px,calc(100vw-32px))] rounded-[16px] border border-line bg-paper p-5 text-ink backdrop:bg-black/40">
      <h2 id="save-att-title" className="font-semibold">Save {item.name} to a project</h2>
      {projects && projects.length === 0 && <p className="mt-2 text-sm text-muted">You don&apos;t have any projects yet.</p>}
      {projects && projects.length > 0 && (
        <label className="mt-3 block text-sm">
          Project
          <select value={pid} onChange={(e) => setPid(e.target.value)} className="mt-1 w-full rounded-[10px] border border-line bg-paper px-3 py-2">
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
      )}
      {done && <p role="status" className="mt-3 text-sm">{done}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-[#b42318]">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={() => dialog.current?.close()} className="rounded-[10px] px-4 py-2 text-sm font-semibold hover:bg-bg">Close</button>
        {!done && <button type="button" disabled={!pid} onClick={save} className="btn-dark rounded-[10px] px-4 py-2 text-sm font-semibold disabled:opacity-60">Save</button>}
      </div>
    </dialog>
  );
}
