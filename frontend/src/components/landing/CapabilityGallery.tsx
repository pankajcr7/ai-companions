"use client";

import Image from "next/image";
import { ScreenCarousel } from "./ScreenCarousel";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import {
  ArrowUpRight, Browser, FilmStrip, Play, DeviceMobile, ChatCircle, Check, DotsThree, FileText, Paperclip, PaperPlaneTilt, SquaresFour, UserCircle, Pause, ArrowClockwise,
} from "@phosphor-icons/react";

const examples = [
  { id: "full-stack", label: "Websites", title: "Slice Rush pizza website.", copy: "Browse the menu and explore a working HTML and CSS site, not a screenshot.", Icon: Browser },
  { id: "motion-graphics", label: "Motion graphics", title: "Make motion graphics.", copy: "Create animated titles, product promos, and explainers you can export as MP4.", Icon: FilmStrip },
  { id: "mobile-apps", label: "Mobile apps", title: "Build an app for phones.", copy: "Design the screens and build the logic for features like search, carts, and order tracking.", Icon: DeviceMobile },
] as const;

type Example = (typeof examples)[number];
type ExampleId = Example["id"];
// Former demo links now land on the default project rather than a missing target.
const legacyIds = ["video-editing", "image-generation", "project-editing"] as const;
const workbenchIds = ["product", "capabilities", ...examples.map(({ id }) => id), ...legacyIds];

function Promo() {
  const [open, setOpen] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (open && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) void video.current?.play().catch(() => {});
  }, [open]);
  return <div className="cs-reel">
    {open ? <video ref={video} src="/workbench/agent-company-explainer.mp4" poster="/workbench/agent-company-explainer.webp" controls playsInline preload="metadata" aria-label="Agent Company product explainer"><track kind="captions" src="/workbench/agent-company-explainer.vtt" srcLang="en" label="English" /></video>
      : <button className="cs-reel-cover" type="button" onClick={() => setOpen(true)} aria-label="Watch the Agent Company product explainer">
      <Image src="/workbench/agent-company-explainer.webp" alt="" width={1200} height={900} className="cs-new-art" unoptimized /><span><Play size={16} weight="fill" aria-hidden="true" /> Watch the explainer</span>
    </button>}
  </div>;
}

function Stage({ example }: { example: Example }) {
  return (
    <div className="cs-work" data-mode={example.id}>
      <div className="cs-work-head"><span><example.Icon size={15} aria-hidden="true" /> {example.label} preview</span><span>ILLUSTRATIVE DEMO</span></div>
      <div className="cs-canvas">
        {example.id === "full-stack" && <iframe className="cw-food-frame" title="Slice Rush pizza website" src="/workbench/slice-rush.html" sandbox="" loading="lazy" />}
        {example.id === "motion-graphics" && <Promo />}
        {example.id === "mobile-apps" && <ScreenCarousel kind="app" />}
      </div>
      <div className="cs-work-foot">
        {example.id === "full-stack" && <a className="cw-food-open" href="/workbench/slice-rush.html" target="_blank" rel="noreferrer">Open the full website <ArrowUpRight size={14} aria-hidden="true" /></a>}
        {example.id === "motion-graphics" && <span className="cs-demo-note">15 scenes · Agent Company product explainer</span>}
        {example.id === "mobile-apps" && <span className="cs-demo-note">Five mobile app design concepts</span>}
      </div>
    </div>
  );
}

const demoTeam = [
  { id: "sana", name: "Sana", work: "Website design", task: "Build the menu and checkout", tone: "mint", asset: "full-stack", deliverable: "Website preview" },
  { id: "kofi", name: "Kofi", work: "Mobile app", task: "Design ordering and tracking", tone: "sky", asset: "mobile-apps", deliverable: "App screens" },
  { id: "rhea", name: "Rhea", work: "Motion graphics", task: "Animate the launch video", tone: "peach", asset: "motion-graphics", deliverable: "Motion graphics example" },
] as const;

function Portrait({ agent, size = 38 }: { agent: string; size?: number }) {
  return <Image src={"/hero-companions/" + agent + ".webp"} alt="" width={size} height={size} unoptimized />;
}

const briefText = "Build a pizza delivery website, a mobile app, and a short launch video for Slice Rush.";
const novaText = "I’ll split this into three jobs. Sana will build the site, Kofi will handle the app, and Rhea will make the launch video.";
const endAt = 10100;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

function ProjectRun({ onExample, onReady }: { onExample: (id: ExampleId) => void; onReady: (ready: boolean) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const clock = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduce, setReduce] = useState(false);
  const [inForeground, setInForeground] = useState(true);
  const [replay, setReplay] = useState(0);
  const time = reduce ? endAt : elapsed;
  const sent = time >= 2040;
  const thinking = time >= 2310 && time < 3270;
  const reply = time >= 3270;
  const count = [4330, 4870, 5410].filter(cue => time >= cue).length;
  const working = time >= 5900;
  const delivered = time >= 9540;
  const ended = time >= endAt;
  const running = visible && inForeground && !paused && !reduce && !ended;
  const requestDraft = sent ? "" : briefText.slice(0, Math.floor(clamp((time - 290) / 1450) * briefText.length));
  const words = novaText.split(" ");
  const replyText = words.slice(0, Math.ceil(clamp((time - 3270) / 780) * words.length)).join(" ");

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduce(motion.matches);
    const foreground = () => setInForeground(!document.hidden);
    sync(); foreground();
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", foreground);
    const observe = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= .56), { threshold: [.56] });
    const node = root.current;
    if (node) observe.observe(node);
    return () => {
      observe.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", foreground);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const initial = clock.current, start = performance.now();
    let rendered = -100;
    function draw(now: number) {
      const next = Math.min(endAt, initial + Math.max(0, now - start));
      clock.current = next;
      if (next - rendered >= 48 || next === endAt) { rendered = next; setElapsed(next); }
      if (next < endAt) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [running, replay]);

  useEffect(() => { onReady(delivered); }, [onReady, delivered]);

  useLayoutEffect(() => {
    const node = feed.current;
    if (!node || reduce) return;
    node.scrollTo({ top: node.scrollHeight - node.clientHeight, behavior: sent ? "smooth" : "instant" });
  }, [sent, thinking, reply, count, working, delivered, reduce, replay]);

  function restart() {
    clock.current = 0; setElapsed(0); setPaused(false); setReplay(n => n + 1);
    if (feed.current) feed.current.scrollTop = 0;
  }

  return <div className="cw-chat" ref={root} data-cw-chat={delivered ? "ready" : working ? "working" : reply ? "planning" : thinking ? "thinking" : sent ? "sent" : "draft"}>
    <div className="cw-pane-head">
      <span><ChatCircle size={16} /> Project chat</span>
      {!reduce && <div className="cw-playback">
        <button type="button" disabled={ended} aria-label={paused ? "Resume project chat" : "Pause project chat"} onClick={() => setPaused(value => !value)}>{paused ? <Play size={15} weight="fill" aria-hidden="true" /> : <Pause size={15} weight="fill" aria-hidden="true" />}</button>
        <button type="button" aria-label="Replay project chat" onClick={restart}><ArrowClockwise size={16} aria-hidden="true" /></button>
      </div>}
    </div>
    <div className="cw-messages cw-chat-feed" ref={feed} aria-label="Sample project conversation" tabIndex={0}>
      {!sent && <div className="cw-chat-empty"><span className="cw-avatar"><Portrait agent="nova" size={48} /></span><b>New project</b><small>{requestDraft ? "Writing the brief…" : "Nova is ready for your brief."}</small></div>}
      {sent && <div className="cw-brief-msg cw-chat-enter"><p>{briefText}</p><UserCircle size={33} weight="fill" aria-hidden="true" /></div>}
      {(thinking || reply) && <div className="cw-reply cw-chat-enter">
        <div className="cw-avatar"><Portrait agent="nova" size={42} /></div>
        <div><b>Nova</b>{thinking ? <p className="cw-typing" aria-label="Nova is thinking"><i/><i/><i/></p> : <p className="cw-nova-line">{replyText || novaText.slice(0,3)}</p>}</div>
      </div>}
      {count > 0 && <div className="cw-assignments" aria-label="Team assignments">
        {demoTeam.slice(0,count).map(person => <div key={person.id} className="cw-assignment cw-chat-enter" data-tone={person.tone}>
          <Portrait agent={person.id} /><div><b>{person.name} <span>{person.work}</span></b><small>{person.task}</small></div><Check size={16} aria-hidden="true" />
        </div>)}
      </div>}
      {working && <div className="cw-progress-card cw-chat-enter">
        <b>Team progress</b>
        {demoTeam.map(({id,name,tone},i) => {
          const value = Math.round(clamp((time - (5900 + i * 450)) / (2250 + i * 55)) * 100);
          return <div className="cw-live-bar" key={id} data-tone={tone}><span>{name}</span><span className="cw-track" aria-hidden="true"><i style={{"--cw-live":value / 100} as CSSProperties}/></span><span>{value === 100 ? "Ready" : value === 0 ? "Queued" : value + "%"}</span></div>;
        })}
      </div>}
      {delivered && <div className="cw-reply cw-chat-enter cw-finished">
        <div className="cw-avatar"><Portrait agent="nova" size={42} /></div>
        <div><b>Nova</b><p>First pass is ready. Open a preview to review what the team made.</p>
          <div className="cw-chat-files">{demoTeam.map(({ id, asset, deliverable }) => <button key={id} type="button" onClick={() => onExample(asset)}><FileText size={14} aria-hidden="true"/>{deliverable}<ArrowUpRight size={12} aria-hidden="true"/></button>)}</div>
        </div>
      </div>}
    </div>
    <div className="cw-composer" data-cw-send={time >= 1830 && time < 2040}>
      <Paperclip size={18} aria-hidden="true" />
      <span className="cw-composer-text" aria-hidden={!!requestDraft}>{requestDraft || "What would you like to make?"}{requestDraft && <i/>}</span>
      <a href="/sign-up" aria-label="Start your own project"><PaperPlaneTilt size={17} weight="fill" aria-hidden="true" /></a>
    </div>
  </div>;
}

export function CapabilityGallery() {
  const [index, setIndex] = useState(-1);
  const [chatReady, setChatReady] = useState(false);
  const [horizontalTabs, setHorizontalTabs] = useState(false);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const screen = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const example = examples[index];
  const activeId = example?.id ?? "project-demo";

  useEffect(() => {
    const narrow = matchMedia("(max-width: 590px)");
    function syncHash() { setIndex(examples.findIndex(item => "#" + item.id === window.location.hash)); }
    function syncOrientation() { setHorizontalTabs(narrow.matches); }
    syncHash();
    syncOrientation();
    window.addEventListener("hashchange", syncHash);
    narrow.addEventListener("change", syncOrientation);
    return () => {
      window.removeEventListener("hashchange", syncHash);
      narrow.removeEventListener("change", syncOrientation);
    };
  }, []);

  useEffect(() => {
    const node = screen.current;
    if (!node) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, previous = -1;
    const unit = (v: number) => Math.max(0, Math.min(1,v));
    const ease = (x: number) => { const q = unit(x); return q*q*(3-2*q); };
    function paint() {
      frame = 0;
      if (!node) return;
      if (motion.matches) { delete node.dataset.cwMotion; previous = -1; return; }
      const top = node.getBoundingClientRect().top, h = window.innerHeight;
      const p = unit((h*.90 - top)/(h*.93));
      if (Math.abs(p-previous) < .00025) return;
      previous = p;
      node.dataset.cwMotion = "on";
      node.dataset.cwProgress = p.toFixed(3);
      const entry = ease(p/.66);
      const values = {
        "--cw-tilt": (12*(1-entry)).toFixed(3)+"deg",
        "--cw-size": (.945+.055*entry).toFixed(5),
        "--cw-lift": (24*(1-entry)).toFixed(2)+"px",
      };
      Object.entries(values).forEach(([key,value]) => node.style.setProperty(key,String(value)));
    }
    function queue() { if (!frame) frame = requestAnimationFrame(paint); }
    queue();
    window.addEventListener("scroll",queue,{passive:true});
    window.addEventListener("resize",queue,{passive:true});
    motion.addEventListener("change",queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll",queue);
      window.removeEventListener("resize",queue);
      motion.removeEventListener("change",queue);
    };
  }, []);

  function select(next: number) {
    setIndex(next);
    if (workbenchIds.includes(window.location.hash.slice(1))) {
      history.replaceState(history.state, "", "#" + (examples[next]?.id ?? "product"));
    }
  }

  function openExample(id: ExampleId) {
    const next = examples.findIndex(item => item.id === id);
    if (next < 0) return;
    select(next);
    requestAnimationFrame(() => preview.current?.focus());
  }

  function onArrow(event: KeyboardEvent<HTMLButtonElement>, from: number) {
    const length = examples.length + 1, position = from + 1;
    const forward = horizontalTabs ? "ArrowRight" : "ArrowDown";
    const back = horizontalTabs ? "ArrowLeft" : "ArrowUp";
    const next = event.key === "Home" ? 0 : event.key === "End" ? length - 1
      : event.key === forward ? (position + 1) % length
      : event.key === back ? (position + length - 1) % length : -1;
    if (next < 0) return;
    event.preventDefault();
    select(next - 1);
    tabs.current[next]?.focus();
  }

  return (
    <section id="product" className="cw-section" aria-labelledby="cs-title">
      <div id="capabilities" />
      {[...examples.map(({ id }) => id), ...legacyIds].map(id => <span key={id} className="cw-deeplink" id={id} aria-hidden="true" />)}
      <header className="cw-intro">
        <h2 id="cs-title">What are<br />we making?</h2>
        <p>Give Nova a brief, then see how your team plans the work, builds it, and brings it back for review.</p>
      </header>
      <div className="cw-perspective" ref={screen}>
        <div className="cw-laptop" data-cw-view={example ? "example" : "project"}>
          <div className="cw-chrome">
            <span className="cw-lights" aria-hidden="true"><i /><i /><i /></span>
            <span className="cw-session"><i /> Example session</span>
            <DotsThree size={19} aria-hidden="true" />
          </div>
          <div className="cw-workspace">
            <aside className="cw-sidebar">
              <div className="cw-brand"><span aria-hidden="true">••</span><b>Agent Company</b><SquaresFour size={17} aria-hidden="true" /></div>
              <p className="cw-nav-label">WORKSPACE</p>
              <div className="cw-nav" role="tablist" aria-orientation={horizontalTabs ? "horizontal" : "vertical"} aria-label="Explore what Agent Company can make">
                <button type="button" role="tab" aria-selected={index===-1} aria-controls="cs-preview" tabIndex={index===-1?0:-1} id="cw-tab-project-demo" ref={el=>{tabs.current[0]=el;}} onClick={()=>select(-1)} onKeyDown={event=>onArrow(event,-1)}><ChatCircle size={17} aria-hidden="true" /> Project chat</button>
                <span className="cw-nav-divider" aria-hidden="true">CAPABILITIES</span>
                {examples.map(({id,label,Icon},i) => <button type="button" role="tab" aria-selected={index===i} aria-controls="cs-preview" tabIndex={index===i?0:-1} id={"cw-tab-"+id} key={id} ref={el=>{tabs.current[i+1]=el;}} onClick={()=>select(i)} onKeyDown={event=>onArrow(event,i)}><Icon size={16} aria-hidden="true" /> {label}</button>)}
              </div>
              <div className="cw-sidebar-project"><span className="cw-project-mark">S</span><span><b>Slice Rush</b><small>Sample project</small></span></div>
            </aside>
            <div className="cw-main" id="cs-preview" role="tabpanel" tabIndex={0} aria-labelledby={"cw-tab-"+activeId} ref={preview}>
              {example ? <div className="cw-example" key={example.id}><div className="cw-pane-head"><span><example.Icon size={17} aria-hidden="true" /> {example.label}</span><DotsThree size={20} aria-hidden="true" /></div><div className="cw-example-copy"><h3>{example.title}</h3><p>{example.copy}</p></div><Stage example={example} /></div> : <ProjectRun onExample={openExample} onReady={setChatReady} />}
            </div>
            <aside className="cw-inspector" aria-label="Slice Rush project details">
              <div className="cw-pane-head"><span>Slice Rush launch</span><DotsThree size={20} aria-hidden="true" /></div>
              <div className="cw-inspect-body">
                <div className="cw-inspect-title"><b>Team</b><span>3 companions</span></div>
                {demoTeam.map(person => <div className="cw-inspect-agent" data-tone={person.tone} key={person.id}><Portrait agent={person.id} size={45} /><div><b>{person.name}</b><small>{person.work}</small></div><i aria-hidden="true" /></div>)}
                <div className="cw-inspect-title cw-file-title"><b>Deliverables</b></div>
                <div className="cw-files">{demoTeam.map(person=><button key={person.id} type="button" onClick={()=>openExample(person.asset)}><FileText size={17} aria-hidden="true" /><span>{person.deliverable}</span>{chatReady || example ? <ArrowUpRight size={14} aria-hidden="true" /> : <i className="cw-pending-file" aria-hidden="true" />}</button>)}</div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}
