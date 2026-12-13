"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowClockwise, ArrowSquareOut, ArrowsInSimple, ArrowsOutLineHorizontal, ArrowsOutSimple,
  CaretDown, Code, DeviceMobile, File, FileText, Globe, ImageSquare, Monitor, WarningCircle, X,
} from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { APP_PAGE } from "@/lib/app-preview";
import type { OutputKind } from "@/lib/studio";
import "./preview-studio.css";

type Device = "fit" | "desktop" | "phone";
type Kind = OutputKind | "screens" | "app" | "project";
type Website = { base: string; path?: string; revision: string };

const kindLabels = {
  website: ["Website", Globe], app: ["App", Globe], screens: ["Screens", DeviceMobile],
  image: ["Image", ImageSquare], code: ["Code", Code], document: ["Document", FileText],
  file: ["File", File], project: ["Project", File],
} as const;

export function PreviewLoading({ label = "Loading preview" }: { label?: string }) {
  return <div className="pv-state" role="status" aria-busy="true" aria-label={label}>
    <span className="pv-spinner" aria-hidden="true" />{label}…
  </div>;
}

export function PreviewFailure({ message, retry }: { message: string; retry: () => void }) {
  return <div className="pv-state" role="alert">
    <WarningCircle size={28} aria-hidden="true" /><h3>Preview unavailable</h3><p>{message}</p>
    <button type="button" className="studio-secondary" onClick={retry}><ArrowClockwise aria-hidden="true" />Try again</button>
  </div>;
}

// A change of file, revision or project must never leave a previous preview link on screen.
function useWebsite(website?: Website) {
  const { base, path, revision } = website ?? {};
  const key = JSON.stringify([base, path, revision]);
  const [result, setResult] = useState<{ key: string; url?: string; entry?: string; error?: string }>();
  useEffect(() => {
    if (!base) return;
    let ignore = false;
    api<{ url: string; entry?: string }>(`${base}/preview-token`, { method: "POST", body: path ? { path } : undefined })
      .then((response) => { if (!ignore) setResult({ key, ...response }); },
        (error: Error) => { if (!ignore) setResult({ key, error: error.message }); });
    return () => { ignore = true; };
  }, [base, path, key]);
  return result?.key === key ? result : undefined;
}

// Resize the same sandbox, so switching devices keeps the user's scroll, forms, and app state.
function BrowserCanvas({ url, title, device }: { url: string; title: string; device: Device }) {
  const stage = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setBounds({ width: Math.floor(width), height: Math.floor(height) });
    });
    observer.observe(stage.current!);
    return () => observer.disconnect();
  }, []);
  const width = device === "desktop" ? 1280 : device === "phone" ? 390 : bounds.width;
  const scale = width && bounds.width ? Math.min(1, bounds.width / width) : 1;
  const available = Math.floor(bounds.height / scale);
  const height = device === "phone" ? Math.min(available, 844) : available;
  return <div className="pv-browser" data-device={device} ref={stage}>
    {width > 0 && height > 0 && <div className="pv-viewport" style={{ width: width * scale, height: height * scale }}>
      <iframe src={url} title={`Preview of ${title}`} sandbox="allow-scripts allow-forms allow-downloads"
        referrerPolicy="no-referrer" onLoad={() => setLoaded(true)} style={{ width, height, transform: `scale(${scale})` }} />
      {!loaded && <div className="pv-browser-loading"><PreviewLoading label="Loading website" /></div>}
    </div>}
  </div>;
}

type StudioProps = {
  title: string;
  kind: Kind;
  onClose: () => void;
  onRefresh: () => void;
  filePicker?: ReactNode;
  website?: Website;
  children?: ReactNode;
  footer?: ReactNode;
  expanded?: boolean;
  onExpand?: () => void;
};

export function PreviewStudio({ title, kind, onClose, onRefresh, filePicker, website, children, footer, expanded, onExpand }: StudioProps) {
  const [device, setDevice] = useState<Device>("fit");
  const page = useWebsite(website);
  const [label, Icon] = kindLabels[page?.entry === APP_PAGE ? "app" : kind];
  const expandLabel = expanded ? "Collapse preview" : "Expand preview";
  const refreshLabel = filePicker ? "Refresh preview" : "Reload";
  const closeLabel = filePicker ? "Close preview" : "Close";
  return <section className="pv-studio" aria-label="Work preview" data-expanded={expanded}>
    <header className="pv-head">
      <span className="pv-mark"><Icon size={21} aria-hidden="true" /></span>
      <div className="pv-identity">
        <p>{label} preview</p>
        <h2 title={title}>{title}</h2>
      </div>
      <div className="pv-utilities">
        <button type="button" onClick={onRefresh} aria-label={refreshLabel} title={refreshLabel}>
          <ArrowClockwise aria-hidden="true" size={18} />
        </button>
        {page?.url && <a href={page.url} target="_blank" rel="noopener noreferrer" aria-label="Open in new tab" title="Open in new tab">
          <ArrowSquareOut aria-hidden="true" size={18} />
        </a>}
        {onExpand && <button type="button" className="pv-expand" onClick={onExpand} aria-label={expandLabel} title={expandLabel}>
          {expanded ? <ArrowsInSimple aria-hidden="true" size={18} /> : <ArrowsOutSimple aria-hidden="true" size={18} />}
        </button>}
        <button type="button" onClick={onClose} aria-label={closeLabel} title={closeLabel} className="pv-close"><X aria-hidden="true" size={18} /></button>
      </div>
    </header>
    <div className="pv-toolbar">
      {filePicker ? <label className="pv-picker">
        <File size={16} aria-hidden="true" />{filePicker}<CaretDown weight="bold" size={12} aria-hidden="true" />
      </label> : <span className="pv-path">{page?.entry === APP_PAGE ? "Live app" : page?.entry ?? "Project"}</span>}
      {website && <div className="pv-devices" role="group" aria-label="Preview size">
        {([["fit", "Fit", "Fit to panel", ArrowsOutLineHorizontal], ["desktop", "Desktop", "Desktop · 1280 px", Monitor], ["phone", "Phone", "Phone · 390 px", DeviceMobile]] as const)
          .map(([mode, name, help, Glyph]) => <button key={mode} type="button" aria-label={name} aria-pressed={device === mode}
            title={help} onClick={() => setDevice(mode)}><Glyph size={16} aria-hidden="true" /><span>{name}</span></button>)}
      </div>}
    </div>
    <div className="pv-stage">
      {website ? page?.error ? <PreviewFailure message={page.error} retry={onRefresh} />
        : page?.url ? <BrowserCanvas key={website.revision} device={device} title={title} url={page.url} />
        : <PreviewLoading label="Loading website" /> : children}
    </div>
    {footer && <footer className="pv-actions">{footer}</footer>}
  </section>;
}
