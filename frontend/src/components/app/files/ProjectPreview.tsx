"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { ArrowSquareOut, DownloadSimple, FileText, PencilLine } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { APP_PAGE, isAppProject } from "@/lib/app-preview";
import type { TreeEntry } from "@/lib/projects";
import { outputKind } from "@/lib/studio";
import { useWorkspace } from "@/lib/workspace";
import { RichText } from "../chat/RichText";
import { phoneGallery } from "@/lib/mobile-flow";
import { PhoneScreens } from "./PhoneScreens";
import { PreviewFailure, PreviewLoading, PreviewStudio } from "./PreviewStudio";

/** exact: open this file even if the project has phone screens (a file's own Preview button). */
export type PreviewSelection = { projectId: string; title: string; path?: string; exact?: boolean };
export const ResultPreviewContext = createContext<{ open: (selection: PreviewSelection) => void; requestChanges: (selection: PreviewSelection) => void } | null>(null);
export const useResultPreview = () => useContext(ResultPreviewContext);

export function ProjectPreview({ selection, version = "", onClose, onRequestChanges }: { selection: PreviewSelection; version?: string; onClose: () => void; onRequestChanges?: (path?: string) => void }) {
  const { snapshot, wsPath } = useWorkspace();
  const [entries, setEntries] = useState<TreeEntry[] | null>(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState(selection.path ?? "");
  const [userPicked, setUserPicked] = useState(!!selection.exact);
  const [expanded, setExpanded] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const base = wsPath(`/projects/${selection.projectId}`);
  useEffect(() => {
    let cancelled = false;
    api<{ entries: TreeEntry[]; unreachable?: string }>(`${base}/tree`).then((r) => { if (!cancelled) { setEntries(r.entries.filter((e) => e.kind === "file")); setError(r.unreachable ?? ""); } }, (e: Error) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [base, refresh, version]);
  const primary = entries?.find((e) => /(^|\/)index\.html?$/i.test(e.path)) ?? entries?.find((e) => /\.(html?|md|png|webp|jpe?g|txt)$/i.test(e.path)) ?? entries?.[0];
  // The chat's Preview button always passes a file (the project's cover), so a project with screens opens on them until a file is picked.
  const SCREENS = "__screens__";
  const { screens, flowRevision } = phoneGallery(entries ?? []);
  const showScreens = screens.length > 0 && (!userPicked || picked === SCREENS);
  // A React or Next.js app opens as the live app until a single file is picked.
  const isApp = isAppProject((entries ?? []).map((e) => e.path));
  const showApp = !showScreens && isApp && (!userPicked || picked === APP_PAGE);
  const path = showScreens ? undefined : showApp ? APP_PAGE : entries?.some((e) => e.path === picked) ? picked : primary?.path;
  const filePath = path === APP_PAGE ? undefined : path;
  const kind = showScreens ? "screens" : showApp ? "app" : path ? outputKind(path) : "project";
  const revision = `${refresh}:${version}`;
  const reload = () => setRefresh((n) => n + 1);
  function ask(about?: string) {
    setExpanded(false);
    onRequestChanges?.(about);
  }
  const staticScreen = flowRevision !== undefined && screens.some((s) => s.path === filePath);
  const website = !error && !staticScreen && (kind === "website" || kind === "app") ? { base, path, revision } : undefined;
  const download = filePath ? `${base}/download?path=${encodeURIComponent(filePath)}` : `${base}/download.zip`;
  return (
    <PreviewStudio
      title={selection.title}
      kind={kind}
      onClose={onClose}
      onRefresh={reload}
      expanded={expanded}
      onExpand={() => setExpanded((v) => !v)}
      website={website}
      filePicker={
        <select aria-label="Preview file" value={showScreens ? SCREENS : (path ?? "")}
          onChange={(e) => { setPicked(e.target.value); setUserPicked(true); }} disabled={!entries?.length}>
          {!entries?.length && <option value="">{!entries && !error ? "Loading files…" : "No files yet"}</option>}
          {screens.length > 0 && <option value={SCREENS}>Phone screens ({screens.length})</option>}
          {isApp && <option value={APP_PAGE}>Live app</option>}
          {entries?.map((e) => <option key={e.path} value={e.path}>{e.path}</option>)}
        </select>
      }
      footer={<>
        <Link href={`/w/${snapshot.workspace.slug}/projects/${selection.projectId}${filePath ? `?open=${encodeURIComponent(filePath)}` : ""}`}
          className="studio-secondary" aria-label="Open project" title="Open project">
          <ArrowSquareOut aria-hidden="true" size={17} /><span>Open project</span>
        </Link>
        {!!entries?.length && <a className="studio-secondary" href={download} aria-label="Download" title={filePath ? `Download ${filePath}` : "Download ZIP"}>
          <DownloadSimple aria-hidden="true" size={17} /><span>Download</span>
        </a>}
        {onRequestChanges && <button type="button" className="studio-primary" onClick={() => ask(filePath)}>
          <PencilLine aria-hidden="true" size={17} />Request changes
        </button>}
      </>}
    >
      {error ? <PreviewFailure message={error} retry={reload} />
        : !entries ? <PreviewLoading />
        : showScreens || staticScreen ? <PhoneScreens key={revision} base={base} screens={screens} flowRevision={flowRevision} selectedPath={filePath} onAsk={onRequestChanges ? ask : undefined} />
        : filePath ? <PreviewContent key={`${base}:${filePath}:${revision}`} base={base} path={filePath} retry={reload} />
        : <div className="pv-state">
          <FileText size={32} aria-hidden="true" /><h3>No files yet</h3><p>Files will appear here when your team saves them.</p>
        </div>}
    </PreviewStudio>
  );
}

function PreviewContent({ base, path, retry }: { base: string; path: string; retry: () => void }) {
  const [content, setContent] = useState<string | null>(null);
  const [error, setError] = useState("");
  const isText = /\.(md|txt|csv|tsx?|jsx?|css|json|py|sql|ya?ml|xml)$/i.test(path);
  const download = `${base}/download?path=${encodeURIComponent(path)}`;
  useEffect(() => {
    if (!isText) return;
    let cancelled = false;
    api<{ content: string }>(`${base}/files?path=${encodeURIComponent(path)}`).then(
      (r) => { if (!cancelled) setContent(r.content); },
      (e: Error) => { if (!cancelled) setError(e.message); },
    );
    return () => { cancelled = true; };
  }, [base, path, isText]);
  if (error) return <PreviewFailure message={error} retry={retry} />;
  if (outputKind(path) === "image") return <div className="pv-image">
    {/* eslint-disable-next-line @next/next/no-img-element -- private project output */}
    <img src={download} alt={path} onError={() => setError("This image couldn’t be displayed.")} />
  </div>;
  if (isText) return content !== null ? <div className="pv-document">
    {/\.md$/i.test(path) ? <RichText text={content} /> : <pre>{content}</pre>}
  </div> : <PreviewLoading label="Loading document" />;
  return <div className="pv-state">
    <FileText size={36} aria-hidden="true" /><h3>{path.split("/").pop()}</h3>
    <p>Download this file to open it in your preferred app.</p>
    <a href={download} className="studio-primary">Download file</a>
  </div>;
}

export function OutputDialog({ selection, onClose }: { selection: PreviewSelection; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} onClose={onClose} aria-label={`Preview: ${selection.title}`} className="pv-modal">
    <ProjectPreview key={`${selection.projectId}:${selection.path ?? ""}`} selection={selection} onClose={() => ref.current?.close()} />
  </dialog>;
}
