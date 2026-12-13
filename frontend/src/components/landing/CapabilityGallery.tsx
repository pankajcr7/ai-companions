"use client";

import Image from "next/image";
import { useState } from "react";
import {
  ArrowRight, ArrowUpRight, BracketsCurly, CaretUpDown, Database, FilmStrip,
  FrameCorners, ImageSquare, Play, Scissors, TextT,
} from "@phosphor-icons/react";

const editModes = [
  { key: "cut", name: "Trim", Icon: Scissors, caption: "Keep the strongest shot." },
  { key: "text", name: "Titles", Icon: TextT, caption: "Fresh from the oven." },
  { key: "frame", name: "Reframe", Icon: FrameCorners, caption: "Crop for a vertical reel." },
] as const;

function WorkPhoto({ name, sizes, alt = "" }: { name: "crumb" | "ground" | "stillform"; sizes: string; alt?: string }) {
  return <Image src={`/gallery/${name}.webp`} alt={alt} fill unoptimized sizes={sizes} />;
}

function CapabilityTitle({ number, label, id, title, summary }: { number: string; label: string; id: string; title: string; summary: string }) {
  return (
    <div className="cg-copy">
      <p className="cg-label"><span>{number}</span>{label}</p>
      <h3 id={id}>{title}</h3>
      <p className="cg-summary">{summary}</p>
    </div>
  );
}

function MotionGraphics() {
  const [take, setTake] = useState(0);
  return (
    <article id="motion-graphics" className="cg-item cg-motion" aria-labelledby="cg-motion-title">
      <CapabilityTitle number="01" label="Motion graphics" id="cg-motion-title" title="Make a motion graphics video."
        summary="Give the team a brief for an animated promo, explainer, or product demo. Preview the result and export an MP4." />
      <div className="cg-motion-art" data-play={take > 0} key={take}>
        <div className="cg-orbit" aria-hidden="true"><i /><i /><i /></div>
        <div className="cg-motion-ink" aria-hidden="true"><span>Type in motion</span><strong>Make it<br /><em>move.</em></strong></div>
        <span className="cg-art-index">TYPE STUDY / 01</span>
      </div>
      <div className="cg-control-line">
        <span>Animated design sample</span>
        <button type="button" className="cg-btn" onClick={() => setTake(n => n + 1)}><Play size={14} weight="fill" aria-hidden="true" /> {take === 0 ? "Play animation" : "Replay animation"}</button>
      </div>
    </article>
  );
}

function EditVideo() {
  const [mode, setMode] = useState<(typeof editModes)[number]>(editModes[0]);
  return (
    <article id="video-editing" className="cg-item cg-video" aria-labelledby="cg-video-title">
      <CapabilityTitle number="02" label="Video editing" id="cg-video-title" title="Edit footage you already have."
        summary="Upload clips and ask for a tighter cut, text overlays, or a vertical reframe." />
      <div className="cg-edit" data-edit={mode.key}>
        <div className="cg-edit-stage">
          <div className="cg-edit-frame">
            <WorkPhoto name="crumb" sizes="(max-width:760px) 92vw, 490px" />
            {mode.key === "text" && <span>{mode.caption}</span>}
          </div>
        </div>
        <div className="cg-timeline" aria-hidden="true"><span>00:00</span><i /><i /><i /><span>00:08</span></div>
      </div>
      <div className="cg-tools" role="group" aria-label="Example video edits">
        {editModes.map(item => <button key={item.key} type="button" aria-pressed={mode.key === item.key} onClick={() => setMode(item)}><item.Icon size={16} aria-hidden="true" />{item.name}</button>)}
      </div>
      <p className="sr-only" role="status">{mode.caption}</p>
    </article>
  );
}

function Images() {
  return (
    <article id="image-generation" className="cg-item cg-images" aria-labelledby="cg-images-title">
      <CapabilityTitle number="03" label="Image generation" id="cg-images-title" title="Generate images from a description."
        summary="Create campaign visuals, product imagery, or illustrations with an image model." />
      <figure className="cg-image-spread" aria-label="Example of two generated visual directions">
        <div><WorkPhoto name="ground" sizes="(max-width:760px) 48vw, 230px" alt="A chrome ribbon on a black stone pedestal" /><span>01 / OBJECT</span></div>
        <div><WorkPhoto name="crumb" sizes="(max-width:760px) 48vw, 230px" alt="Glazed croissants on a metal tray" /><span>02 / FOOD</span></div>
      </figure>
    </article>
  );
}

function ExistingProject() {
  const [after, setAfter] = useState(true);
  return (
    <article id="project-editing" className="cg-item cg-project" aria-labelledby="cg-project-title">
      <CapabilityTitle number="04" label="Existing projects" id="cg-project-title" title="Improve a project you already have."
        summary="Bring an existing folder or ZIP. Ask for a redesign, a new feature, or a fix. Review the proposed changes before applying them." />
      <div className="cg-revision" data-after={after} aria-label="Example website revision">
        <div className="cg-revision-top"><span><i />stillform / home</span><span>DESIGN PREVIEW</span></div>
        <div className="cg-revision-stage">
          {after && <WorkPhoto name="stillform" sizes="(max-width:760px) 92vw, 720px" />}
          <span>STILLFORM STUDIO</span>
          <strong>{after ? "Built for belonging." : "Architecture and interiors."}</strong>
          <span>{after ? "Explore selected work" : "View portfolio"}</span>
        </div>
      </div>
      <div className="cg-control-line"><span>{after ? "After · proposed update" : "Before · original layout"}</span>
        <div className="cg-tools" role="group" aria-label="Compare project revision">
          <button type="button" aria-pressed={!after} onClick={() => setAfter(false)}>Before</button>
          <button type="button" aria-pressed={after} onClick={() => setAfter(true)}>After</button>
        </div>
      </div>
    </article>
  );
}

function FullStack() {
  return (
    <article id="full-stack" className="cg-item cg-fullstack" aria-labelledby="cg-fullstack-title">
      <CapabilityTitle number="05" label="Full-stack development" id="cg-fullstack-title" title="Build the frontend and backend."
        summary="Create a complete website or web app: the pages people use, plus the APIs and database logic behind them." />
      <div className="cg-stack-visual" aria-label="Illustration of a full-stack website with an inquiry form, an API, and data storage">
        <div className="cg-browser">
          <span className="cg-browser-top"><i /><i /><i /><span>stillform / inquiries</span></span>
          <div className="cg-browser-body">
            <span>Studio requests</span><strong>Start a project.</strong>
            <div className="cg-fields" aria-hidden="true"><span>Project name</span><span>Project type <CaretUpDown size={13} /></span><span>Send an inquiry <ArrowRight size={14} /></span></div>
          </div>
        </div>
        <div className="cg-stack">
          <div><FrameCorners size={19} aria-hidden="true" /><span><strong>Frontend</strong><small>Pages and forms</small></span></div>
          <div><BracketsCurly size={19} aria-hidden="true" /><span><strong>Backend</strong><small>APIs and server logic</small></span></div>
          <div><Database size={19} aria-hidden="true" /><span><strong>Database</strong><small>Project data and records</small></span></div>
        </div>
      </div>
    </article>
  );
}

export const capabilityLinks = [
  ["motion-graphics", "Motion graphics", FilmStrip],
  ["video-editing", "Video editing", Scissors],
  ["image-generation", "Image generation", ImageSquare],
  ["project-editing", "Project edits", FrameCorners],
  ["full-stack", "Full-stack websites", BracketsCurly],
] as const;

export function CapabilityGallery() {
  return (
    <section id="product" className="sl-wrap sl-section cg" aria-labelledby="cg-title">
      <div className="cg-head" id="capabilities">
        <div><p className="cg-label">What your team can do</p><h2 id="cg-title">Make it. Edit it. Build it.</h2></div>
        <p>Start with an idea, a video, or an existing codebase. Your AI team can work across design, video, and software.</p>
      </div>
      <nav className="cg-index" aria-label="Capabilities">
        {capabilityLinks.map(([id, label, Icon]) => <a href={`#${id}`} key={id}><Icon size={17} aria-hidden="true" />{label}</a>)}
      </nav>
      <div className="cg-grid"><MotionGraphics /><EditVideo /><Images /><ExistingProject /><FullStack /></div>
      <div className="cg-end"><p>Have something of your own to make?</p><a className="sl-btn" href="/sign-up">Create your team <ArrowUpRight size={16} aria-hidden="true" /></a></div>
    </section>
  );
}
