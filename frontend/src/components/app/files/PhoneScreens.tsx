"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowCounterClockwise, DeviceMobile, DownloadSimple, PencilLine, Play, X } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { parseMobileFlow, type MobileFlowStep, type SavedScreen } from "@/lib/mobile-flow";
import { staticPreview } from "@/lib/studio";
import { PreviewLoading } from "./PreviewStudio";

const W = 390;
const H = 844;
const SCALE = 0.5;

type GalleryProps = { base: string; screens: SavedScreen[]; flowRevision?: number; onAsk?: (path: string) => void; selectedPath?: string };
type Source = { url: string } | { html: string };
type GalleryData = { prefix: string } | { steps: MobileFlowStep[] } | { error: string };

function Gallery({ base, screens, flowRevision, onAsk, selectedPath }: GalleryProps) {
  const [data, setData] = useState<GalleryData>();
  const [open, setOpen] = useState<SavedScreen | null>(null);
  const [playing, setPlaying] = useState(false);
  // This component is keyed to the project, screen and manifest revisions.
  // Keep one snapshot even if a parent re-creates the same array on each poll.
  const [snapshot] = useState(screens);
  useEffect(() => {
    let cancelled = false;
    async function load(): Promise<GalleryData> {
      if (flowRevision === undefined) {
        // Only legacy galleries use signed links and allow interactive full-size previews.
        const r = await api<{ url: string }>(`${base}/preview-token`, { method: "POST", body: { path: snapshot[0].path } });
        return { prefix: `${r.url.split("/").slice(0, 4).join("/")}/` };
      }
      const response = await api<{ status?: string; reason?: string }>(`${base}/mobile-flow`);
      const steps = parseMobileFlow(response, snapshot, flowRevision);
      if (steps) return { steps };
      const reason = response?.status !== "ready" && typeof response?.reason === "string" ? response.reason : "Refresh to load the latest saved screens.";
      return { error: reason };
    }
    load().then(
      (result) => { if (!cancelled) setData(result); },
      (e: Error) => { if (!cancelled) setData({ error: e.message }); },
    );
    return () => { cancelled = true; };
  }, [base, snapshot, flowRevision]);

  if (!data) return <PreviewLoading label="Loading screens" />;
  if ("error" in data && flowRevision === undefined) return <p role="alert" className="p-4 text-sm">{data.error}</p>;
  const steps = "steps" in data ? data.steps : null;
  function source(path: string): Source | undefined {
    if (data && "prefix" in data) return { url: data.prefix + path.split("/").map(encodeURIComponent).join("/") };
    const step = steps?.find((s) => s.screen === path);
    return step && { html: step.html };
  }

  return (
    <div className="pv-gallery">
      {steps && !selectedPath && <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" className="studio-primary pv-play" onClick={() => setPlaying(true)}>
          <Play size={16} weight="fill" aria-hidden="true" />Play prototype
        </button>
        <span className="text-sm text-muted">{steps.length} steps · Saved screens only</span>
      </div>}
      {"error" in data && <p role="status" className="px-4 text-center text-sm"><strong>Prototype unavailable.</strong> {data.error}</p>}
      <div className="pv-phones">
        {screens.filter((s) => !selectedPath || s.path === selectedPath).map((s) => {
          const preview = source(s.path);
          return (
            <figure key={s.path} className="pv-screen">
              <figcaption title={s.name}>{s.name}</figcaption>
              {preview ? <button type="button" onClick={() => setOpen(s)} aria-label={`Open ${s.name} full size`} className="rounded-[30px]">
                <Phone source={preview} title={`${s.name} screen`} scale={SCALE} />
              </button> : steps ? <button className="studio-secondary" type="button" onClick={() => setOpen(s)} aria-label={`Open ${s.name} full size`}>
                <DeviceMobile size={16} aria-hidden="true" />View screen
              </button> : <span className="text-sm text-muted">Preview unavailable</span>}
              {onAsk && <button onClick={() => onAsk(s.path)} aria-label={`Ask for changes to ${s.name}`} className="studio-secondary text-xs"><PencilLine size={13} />Ask for changes</button>}
            </figure>
          );
        })}
      </div>
      <a href={`${base}/download.zip`} className="studio-secondary pv-gallery-download"><DownloadSimple size={15} />Download screens</a>
      {open && <FullSize source={source(open.path)} base={base} screen={open} onClose={() => setOpen(null)} />}
      {playing && steps && <Prototype steps={steps} screens={screens} onClose={() => setPlaying(false)} />}
    </div>
  );
}

export function PhoneScreens(props: GalleryProps) {
  if (!props.screens.length) return null;
  const key = JSON.stringify([props.base, props.flowRevision, props.screens.map((s) => [s.path, s.revision])]);
  return <Gallery key={key} {...props} />;
}

/** A static prototype never gives an iframe an origin, scripts, links, forms or input. */
function Phone({ source, title, scale, interactive = false }: { source: Source; title: string; scale: number; interactive?: boolean }) {
  const style = { width: W, height: H, transform: `scale(${scale})`, transformOrigin: "top left", border: 0 };
  return (
    <div inert={!interactive || "html" in source} style={{ width: W * scale, height: H * scale }} className="pv-phone">
      {"html" in source
        ? <iframe srcDoc={"<!doctype html>" + staticPreview(source.html)} title={title} sandbox="" tabIndex={-1} referrerPolicy="no-referrer" style={style} />
        : <iframe src={source.url} title={title} loading="lazy" sandbox="allow-scripts allow-forms" referrerPolicy="no-referrer" style={style} />}
    </div>
  );
}

function Prototype({ steps, screens, onClose }: { steps: MobileFlowStep[]; screens: SavedScreen[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const name = screens.find((s) => s.path === step.screen)!.name;
  useEffect(() => {
    dialog.current?.showModal();
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setScale(Math.min(1, width / W, height / H));
    });
    observer.observe(stage.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <dialog ref={dialog} aria-label="Mobile prototype" className="pv-screens-dialog pv-prototype" onClose={(e) => { e.stopPropagation(); onClose(); }}>
      <header aria-live="polite" aria-atomic="true">
        <h2 title={name}>{name}</h2><span>{index + 1} / {steps.length}</span>
        <button type="button" aria-label="Close" className="studio-icon-button" onClick={() => dialog.current?.close()}><X size={18} /></button>
      </header>
      <p>Design preview only. Use the buttons below to move between screens. No data is saved.</p>
      <div className="pv-prototype-stage" ref={stage}>
        <Phone key={step.screen} source={{ html: step.html }} title={`${name} prototype screen`} scale={scale} />
      </div>
      <footer>
        <button type="button" className="studio-secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}><ArrowLeft size={16} aria-hidden="true" />Back</button>
        {step.action ? <button type="button" className="studio-primary" onClick={() => setIndex(index + 1)}>{step.action}<ArrowRight size={16} aria-hidden="true" /></button>
          : <button type="button" className="studio-primary" onClick={() => setIndex(0)}><ArrowCounterClockwise size={16} aria-hidden="true" />Restart</button>}
      </footer>
    </dialog>
  );
}

function FullSize({ source, base, screen, onClose }: { source?: Source; base: string; screen: SavedScreen; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [scale, setScale] = useState(1);
  const [extra, setExtra] = useState<Source | null>();
  useEffect(() => {
    function fit() { setScale(Math.min(1, (window.innerWidth - 56) / W, (window.innerHeight - 128) / H)); }
    fit();
    dialog.current?.showModal();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  // Only fetch an extra screen outside a valid journey on explicit request.
  // Use the same offline preview policy as project covers, not a signed link.
  const loadExtra = !source;
  useEffect(() => {
    if (!loadExtra) return;
    let cancelled = false;
    api<{ content: string }>(`${base}/files?path=${encodeURIComponent(screen.path)}`).then(
      (r) => { if (!cancelled) setExtra({ html: r.content }); },
      () => { if (!cancelled) setExtra(null); },
    );
    return () => { cancelled = true; };
  }, [base, screen.path, loadExtra]);
  const preview = source ?? extra;
  return (
    // React passes "close" up its tree: stop it here so the gallery dialog around this one stays open.
    <dialog ref={dialog} aria-label={screen.name} onClose={(e) => { e.stopPropagation(); onClose(); }} className="pv-screens-dialog pv-screen-focus">
      <header><h2 title={screen.name}>{screen.name}</h2><button onClick={() => dialog.current?.close()} aria-label="Close" className="studio-icon-button"><X size={18} /></button></header>
      {preview ? <Phone source={preview} title={`${screen.name} screen, full size`} scale={scale} interactive />
        : extra === null ? <p role="alert">Preview unavailable.</p> : <PreviewLoading label="Loading screen" />}
    </dialog>
  );
}

/** The gallery in its own dialog, for the project page. */
export function PhoneScreensDialog({ onClose, ...props }: GalleryProps & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} aria-label="Phone screens" onClose={onClose} className="pv-screens-dialog pv-collection">
      <header><DeviceMobile size={20} aria-hidden="true" /><h2>Phone screens</h2><span>{props.screens.length}</span><button onClick={() => dialog.current?.close()} aria-label="Close" className="studio-icon-button"><X size={18} /></button></header>
      <PhoneScreens {...props} />
    </dialog>
  );
}
