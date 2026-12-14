"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowUpRight, Code, DotsThree, DownloadSimple, Eye, FilePlus, FolderOpen, FolderPlus, FolderSimple, MagnifyingGlass, UploadSimple, X } from "@phosphor-icons/react";
import { api, ApiError } from "@/lib/api";
import { desktopBridge, noSubscribe } from "@/lib/desktop";
import { isAppProject } from "@/lib/app-preview";
import { formatBytes, type ProjectSummary, type ProjectSummaryInfo, type TreeEntry } from "@/lib/projects";
import { canAdmin, canEdit } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { FileTree, type TreeAction } from "@/components/app/files/FileTree";
import { SummaryBox } from "@/components/app/files/SummaryBox";
import { HistoryPanel } from "@/components/app/files/HistoryPanel";
import { PreviewDialog } from "@/components/app/files/PreviewDialog";
import { PhoneScreensDialog } from "@/components/app/files/PhoneScreens";
import { phoneGallery } from "@/lib/mobile-flow";
import { UploadDialog } from "@/components/app/files/UploadDialog";
import { friendlyDate } from "@/lib/studio";
import "../projects-workspace.css";

const CodeEditor = dynamic(() => import("@/components/app/files/CodeEditor").then((m) => m.CodeEditor), { ssr: false, loading: () => <div className="h-full animate-pulse bg-bg" /> });

type Open = { path: string; kind: "text"; content: string; saved: string; revision: number } | { path: string; kind: "image" | "binary"; size: number };
const IMAGE = /\.(png|jpe?g|gif|webp)$/i;
const q = (p: string) => `path=${encodeURIComponent(p)}`;
const inside = (path: string, parent: string) => path === parent || path.startsWith(`${parent}/`);

export default function ProjectWorkspace() {
  const { snapshot, wsPath } = useWorkspace();
  const { pid } = useParams<{ pid: string }>();
  const router = useRouter();
  const base = wsPath(`/projects/${pid}`);
  const editable = canEdit(snapshot.role);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [entries, setEntries] = useState<TreeEntry[]>([]);
  const [summary, setSummary] = useState<ProjectSummaryInfo | null>(null);
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState<Open | null>(null);
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [history, setHistory] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pane, setPane] = useState<"tree" | "editor">("tree");
  const [previewing, setPreviewing] = useState(false);
  const [showingScreens, setShowingScreens] = useState(false);
  const { screens, flowRevision } = phoneGallery(entries);
  const opened = useRef(false);
  const briefDialog = useRef<HTMLDialogElement>(null);
  const theme = snapshot.preferences.theme;
  const dark = theme === "dark" || (theme === "system" && typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  const desk = useSyncExternalStore(noSubscribe, desktopBridge, () => null);
  const [folder, setFolder] = useState<string | null>(null);
  const [unreachable, setUnreachable] = useState("");
  const onDevice = !!project?.onDevice;
  const loadTree = useCallback(
    () =>
      api<{ project: ProjectSummary; entries: TreeEntry[]; summary: ProjectSummaryInfo | null; unreachable?: string }>(`${base}/tree`).then((r) => {
        setProject(r.project);
        setEntries(r.entries);
        setSummary(r.summary);
        setUnreachable(r.unreachable ?? "");
      }),
    [base],
  );
  useEffect(() => {
    if (desk && onDevice) void desk.folderOf(pid).then(setFolder);
  }, [desk, onDevice, pid]);
  // A folder changes outside the app too (the team, VS Code, Finder): its file list stays current.
  useEffect(() => {
    if (!onDevice) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadTree().catch(() => {});
    }, 10_000);
    return () => clearInterval(timer);
  }, [onDevice, loadTree]);
  useEffect(() => {
    loadTree().catch((e) => setNotice((e as Error).message));
  }, [loadTree]);

  const dirty = open?.kind === "text" && open.content !== open.saved;

  // Links from a goal's "Files created" open the file directly.
  useEffect(() => {
    if (opened.current || !entries.length) return;
    opened.current = true;
    const path = new URLSearchParams(window.location.search).get("open");
    if (path && entries.some((e) => e.path === path)) openFile(path, true);
  });

  async function openFile(path: string, force = false) {
    if (!force && dirty && !confirm("You have unsaved changes. Discard them?")) return;
    setConflict(false);
    setNotice("");
    setPane("editor");
    const entry = entries.find((e) => e.path === path);
    if (IMAGE.test(path)) return setOpen({ path, kind: "image", size: entry?.size ?? 0 });
    try {
      const f = await api<{ content: string; revision: number }>(`${base}/files?${q(path)}`);
      setOpen({ path, kind: "text", content: f.content, saved: f.content, revision: f.revision });
    } catch (e) {
      if (e instanceof ApiError && e.status === 415) setOpen({ path, kind: "binary", size: entry?.size ?? 0 });
      else setNotice((e as Error).message);
    }
  }

  async function save() {
    if (open?.kind !== "text" || busy || !editable) return;
    const sent = open;
    setBusy(true);
    try {
      const r = await api<{ revision: number }>(`${base}/files`, { method: "PUT", body: { path: sent.path, content: sent.content, baseRevision: sent.revision } });
      // Keep anything typed while the save was in flight; only the sent text counts as saved.
      setOpen((o) => (o?.kind === "text" && o.path === sent.path ? { ...o, saved: sent.content, revision: r.revision } : o));
      setNotice(onDevice ? "Saved to the folder." : `Saved version ${r.revision}.`);
      await loadTree();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setConflict(true);
      else setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function act(kind: TreeAction, path: string | null) {
    setNotice("");
    try {
      if (kind === "download" && path) {
        const a = document.createElement("a");
        a.href = `${base}/download?${q(path)}`;
        a.click();
      }
      if (kind === "history" && path) setHistory(path);
      if (kind === "upload") setUploading(true);
      if (kind === "newFile" || kind === "newFolder") {
        const name = prompt(kind === "newFile" ? "New file name (for example notes.md)" : "New folder name");
        if (!name?.trim()) return;
        const target = path ? `${path}/${name.trim()}` : name.trim();
        if (kind === "newFile") {
          await api(`${base}/files`, { method: "PUT", body: { path: target, content: "", baseRevision: 0 } });
          await loadTree();
          await openFile(target);
        } else {
          await api(`${base}/folders`, { method: "POST", body: { path: target } });
          await loadTree();
        }
      }
      if (kind === "rename" && path) {
        const to = prompt("New path", path);
        if (!to?.trim() || to.trim() === path) return;
        if (open && inside(open.path, path) && dirty && !confirm("You have unsaved changes in the open file. Discard them?")) return;
        await api(`${base}/move`, { method: "POST", body: { from: path, to: to.trim() } });
        if (open && inside(open.path, path)) setOpen(null);
        await loadTree();
      }
      if (kind === "delete" && path) {
        if (!confirm(onDevice ? `Move ${path} to the Trash?` : `Delete ${path}? Its history is deleted too.`)) return;
        await api(`${base}/entries?${q(path)}`, { method: "DELETE" });
        if (open && inside(open.path, path)) setOpen(null);
        await loadTree();
      }
    } catch (e) {
      setNotice((e as Error).message);
    }
  }

  async function deleteProject() {
    if (!confirm(onDevice ? `Remove the project ${project?.name}? The folder and its files stay on your computer.` : `Delete the project ${project?.name}? This can't be undone.`)) return;
    try {
      await api(base, { method: "DELETE" });
      if (onDevice) await desk?.forget(pid);
      router.push(projectsHref);
    } catch (e) {
      setNotice((e as Error).message);
    }
  }

  const projectsHref = `/w/${snapshot.workspace.slug}/projects`;
  const iconBtn = "pj-file-tool";
  const filePaths = entries.filter((e) => e.kind === "file").map((e) => e.path);
  // A mobile-only project opens its static gallery instead of issuing an active website preview link.
  const canPreview = filePaths.some((path) => /\.html?$/i.test(path) && (flowRevision === undefined || !screens.some((s) => s.path === path))) || isAppProject(filePaths);
  const firstFile = filePaths.find((path) => !path.startsWith(".")) ?? filePaths[0];
  return (
    <div className="pj-room">
      <header className="pj-room-header">
        <div className="pj-room-title">
          <Link href={projectsHref} className="pj-back"><ArrowLeft size={14} aria-hidden="true" />Projects</Link>
          <h1>{project?.name ?? "Project"}</h1>
          {project && <p>{onDevice ? "Local folder" : `${project.fileCount} ${project.fileCount === 1 ? "file" : "files"} · ${formatBytes(project.totalBytes)}`} <span aria-hidden="true">/</span> {friendlyDate(project.updatedAt)}</p>}
        </div>
        {project && <div className="pj-room-actions">
          {canPreview && <button onClick={() => setPreviewing(true)} className="studio-primary"><Eye size={17} aria-hidden="true" />Preview</button>}
          {screens.length > 0 && <button onClick={() => setShowingScreens(true)} className={canPreview ? "studio-secondary" : "studio-primary"}>Phone screens</button>}
          <button onClick={() => briefDialog.current?.showModal()} className="studio-secondary">Project summary</button>
          {!onDevice && <a href={`${base}/download.zip`} className="studio-secondary"><DownloadSimple size={16} aria-hidden="true" />Download ZIP</a>}
          {canAdmin(snapshot.role) && <details className="pj-more">
            <summary aria-label="Project actions" title="Project actions"><DotsThree size={22} weight="bold" aria-hidden="true" /></summary>
            <div><button onClick={deleteProject}>Delete project</button></div>
          </details>}
        </div>}
      </header>
      <dialog ref={briefDialog} className="pj-summary-dialog" aria-labelledby="pj-summary-title">
        <header><h2 id="pj-summary-title">Project summary</h2><button type="button" aria-label="Close project summary" onClick={() => briefDialog.current?.close()} className="pj-file-tool"><X size={19} aria-hidden="true" /></button></header>
        <SummaryBox
          base={base}
          summary={summary}
          editable={editable}
          hasBrief={entries.some((e) => e.path.toLowerCase() === ".company/brief.md")}
          hasBrand={entries.some((e) => e.path.toLowerCase() === ".company/brand.md")}
          onChanged={loadTree}
          onOpenFile={(p) => { briefDialog.current?.close(); void openFile(p); }}
        />
      </dialog>
      {onDevice && (
        <section aria-label="Folder on your computer" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-paper px-4 py-2 text-sm">
          <FolderOpen size={16} aria-hidden="true" className="shrink-0 text-muted" />
          <span className="font-medium">{folder ?? "A folder on your computer"}</span>
          {folder && desk && <button onClick={() => void desk.showFolder(pid)} className="rounded-[8px] px-2.5 py-1 font-semibold hover:bg-bg">Show folder</button>}
          <span className="text-muted">The team edits these files directly. Earlier versions are in each file&apos;s History.</span>
          {unreachable && <p role="status" className="w-full font-medium text-[#b54708]">{unreachable}</p>}
        </section>
      )}
      {previewing && <PreviewDialog projectApi={base} title={project?.name ?? "Project"} onClose={() => setPreviewing(false)} />}
      {showingScreens && <PhoneScreensDialog base={base} screens={screens} flowRevision={flowRevision} onClose={() => setShowingScreens(false)} />}
      {notice && <p role="status" className="bg-bg px-4 py-2 text-sm">{notice}</p>}
      <div className="pj-room-switch" role="group" aria-label="View">
        {(["tree", "editor"] as const).map((p) => (
          <button key={p} aria-pressed={pane === p} onClick={() => setPane(p)} className="pj-pane-switch">
            {p === "tree" ? "Files" : "Editor"}
          </button>
        ))}
      </div>
      <div className="pj-room-panels">
        <section aria-label="Files" className="pj-files-panel" data-pane-open={pane === "tree"}>
          <div className="pj-pane-title"><FolderSimple size={17} aria-hidden="true" /><h2>Files</h2><span>{filePaths.length}</span></div>
          <div className="pj-file-tools">
            <label className="pj-file-filter"><MagnifyingGlass size={16} aria-hidden="true" />
              <span className="sr-only">Filter files</span>
              <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter files" />
            </label>
            {editable && (
              <>
                <button aria-label="New file" title="New file" onClick={() => act("newFile", null)} className={iconBtn}><FilePlus size={16} /></button>
                <button aria-label="New folder" title="New folder" onClick={() => act("newFolder", null)} className={iconBtn}><FolderPlus size={16} /></button>
                {!onDevice && <button aria-label="Upload into project" title="Upload into project" onClick={() => act("upload", null)} className={iconBtn}><UploadSimple size={16} /></button>}
              </>
            )}
          </div>
          <div className="pj-tree-body">
            <FileTree entries={entries} selected={open?.path ?? null} filter={filter} editable={editable} onOpen={(p) => openFile(p)} onAction={act} />
          </div>
        </section>
        <section aria-label="Editor" className="pj-editor-panel" data-pane-open={pane === "editor"}>
          {!open && <>
            <div className="pj-pane-title"><Code size={17} aria-hidden="true" /><h2>Editor</h2></div>
            <div className="pj-editor-empty">
              <span aria-hidden="true"><Code size={31} /></span>
              <h3>Choose a file to open it.</h3>
              <p>{firstFile ? "Use the file browser to view, edit, or check the history of your project files." : "Add a file to this project to start working here."}</p>
              <button className="studio-primary pj-show-files" onClick={() => setPane("tree")}><FolderSimple size={15} aria-hidden="true" />Show files</button>
              {firstFile && <button className="studio-secondary pj-open-first" onClick={() => openFile(firstFile)}>Open {firstFile.split("/").pop()}<ArrowUpRight size={15} aria-hidden="true" /></button>}
            </div>
          </>}
          {open && (
            <>
              <div className="pj-editor-toolbar">
                <Code size={17} aria-hidden="true" className="shrink-0" />
                <p className="min-w-0 flex-1 truncate font-mono text-sm" title={open.path}>{open.path}</p>
                {dirty && <span className="pj-unsaved">Unsaved</span>}
                {open.kind === "text" && <button onClick={() => setHistory(open.path)} className="rounded-[8px] px-2.5 py-1.5 text-sm hover:bg-bg">History</button>}
                {open.kind === "text" && editable && (
                  <button disabled={!dirty || busy} onClick={save} className="btn-dark rounded-[10px] px-3 py-1.5 text-sm font-semibold disabled:opacity-60">{busy ? "Saving..." : "Save"}</button>
                )}
              </div>
              {conflict && open.kind === "text" && (
                <div role="alert" className="flex flex-wrap items-center gap-2 bg-[#fff4d6] px-3 py-2 text-sm text-[#5c4300]">
                  This file changed since you opened it. Your text is still here.
                  <button onClick={() => navigator.clipboard?.writeText(open.content)} className="underline">Copy my text</button>
                  <button onClick={() => openFile(open.path, true)} className="underline">Load the latest version</button>
                </div>
              )}
              <div className="min-h-0 flex-1">
                {open.kind === "text" && (
                  <CodeEditor
                    key={open.path}
                    value={open.content}
                    path={open.path}
                    readOnly={!editable}
                    dark={dark}
                    onChange={(v) => setOpen((o) => (o?.kind === "text" ? { ...o, content: v } : o))}
                    onSave={save}
                  />
                )}
                {open.kind === "image" && (
                  <div className="grid h-full place-items-center bg-bg p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`${base}/download?${q(open.path)}`} alt={open.path} className="max-h-full max-w-full rounded-[8px] border border-line" />
                  </div>
                )}
                {open.kind === "binary" && (
                  <div className="grid h-full place-items-center p-6 text-center text-sm">
                    <div>
                      <p>This file can&apos;t be opened in the editor ({formatBytes(open.size)}).</p>
                      <div className="mt-3 flex justify-center gap-2">
                        {open.path.toLowerCase().endsWith(".pdf") && (
                          <a href={`${base}/download?${q(open.path)}`} target="_blank" rel="noreferrer" className="btn-dark inline-block rounded-[10px] px-4 py-2 font-semibold">Open PDF</a>
                        )}
                        <a href={`${base}/download?${q(open.path)}`} download className="btn-light inline-block rounded-[10px] px-4 py-2 font-semibold">Download</a>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
        {history && (
          <div className="pj-history-panel">
            <HistoryPanel
              key={history}
              path={history}
              base={base}
              editable={editable}
              unsaved={dirty && open?.path === history}
              onClose={() => setHistory(null)}
              onRestored={async () => {
                const restored = history;
                setHistory(null);
                await loadTree();
                if (open?.path === restored) await openFile(restored, true);
                setNotice("Version restored.");
              }}
            />
          </div>
        )}
      </div>
      {uploading && (
        <UploadDialog
          projectId={pid}
          onClose={() => setUploading(false)}
          onDone={() => {
            setUploading(false);
            loadTree();
          }}
        />
      )}
    </div>
  );
}
