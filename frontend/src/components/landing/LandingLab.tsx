"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowCounterClockwise, ArrowRight, ArrowUpRight, CaretDown,
  Check, FileText, Pause, Play, Stack,
} from "@phosphor-icons/react";
import { crew, missions } from "./experience-data";
import { StudioArtwork, TrailArtwork } from "./ReviewArtwork";

type Mission = (typeof missions)[number];

const samples = {
  website: {
    scope: "Build an architecture studio site that turns a portfolio visit into a project enquiry.",
    jobs: ["Art-direct the studio", "Build the portfolio", "Review on mobile"],
    tasks: ["Set the visual identity and project hierarchy.", "Build the homepage and selected-work view.", "Check contrast, keyboard access, and phone layouts."],
    notes: ["Stillform design handoff", "Keep the homes prominent. Use warm limestone, spruce shadows, and editorial serif type.", "Lead with selected work rather than a services grid. The archive must work from a keyboard."],
    review: ["Website review", "Selected work opens from the keyboard and returns to the home view.", "Project names remain visible at narrow widths."],
    action: "View projects",
  },
  mobile: {
    scope: "Design a phone-first hiking app that makes it easy to judge a trail before setting out.",
    jobs: ["Plan the trail flow", "Build the map preview", "Check route readability"],
    tasks: ["Put distance and ascent in the first view.", "Connect the route map with an elevation profile.", "Check text contrast and touch targets."],
    notes: ["Strata screen specification", "Keep the route and elevation connected, with matching distance and ascent.", "Use bright wayfinding against dark forest contours. Make the map and profile reachable with one action."],
    review: ["Route preview review", "Map and profile share the same distance and ascent.", "Important route information stays visible without relying on colour alone."],
    action: "Elevation profile",
  },
  campaign: {
    scope: "Plan seven morning posts around the bakery’s daily specials.",
    jobs: ["Plan a week of posts", "Write the captions", "Review each post"],
    tasks: ["Match seven pastries to the baking schedule.", "Write a caption for each morning.", "Check opening times and image descriptions."],
    notes: ["The weekly bake", "Mon · Croissants   /   Tue · Sourdough   /   Wed · Brioche", "Thu · Baguettes   /   Fri · Buns   /   Sat · Tartlets   /   Sun · Focaccia"],
    review: ["Campaign checks", "Each caption matches the day’s featured bake.", "All seven posts include an image description and a time."],
    action: "Next post",
  },
  fix: {
    scope: "Speed up checkout while keeping discounts and totals intact.",
    jobs: ["Trace the slowdown", "Patch checkout", "Verify cart totals"],
    tasks: ["Trace the cart and shipping requests.", "Start independent requests together.", "Compare totals with and without discounts."],
    notes: ["Checkout trace", "Shipping waits for the cart refresh, even though both use the same session.", "Run the requests together and wait for both before calculating the total."],
    review: ["Patch checks", "The same cart returns the same total with a discount.", "A delayed shipping quote keeps the payment button disabled."],
    action: "Show original",
  },
  deck: {
    scope: "Tell the startup’s story in six slides, from problem to funding ask.",
    jobs: ["Outline the story", "Design six slides", "Check the sources"],
    tasks: ["Define the audience and market opportunity.", "Build six slides around one idea each.", "Check the claims and small-screen legibility."],
    notes: ["Workspace research", "Small teams want a place to meet without signing a long lease.", "Compare the cost of a day pass with a private room by the month."],
    review: ["Deck checks", "Each slide leads with a single claim.", "Market assumptions are labeled and the ask fits on one slide."],
    action: "Next slide",
  },
} as const;

const stages = ["Brief", "Handoffs", "Files"] as const;
const caseTitles = {
  website: "Stillform Studio",
  mobile: "Strata Trails",
  campaign: "Corner Crumb",
  fix: "Store checkout",
  deck: "Common Ground",
} as const;
const durations = [3400, 5700];
const motionQuery = "(prefers-reduced-motion: reduce)";
const still = () => document.documentElement.dataset.motion === "off" || matchMedia(motionQuery).matches;
const serverStill = () => false;

function listenForMotion(update: () => void) {
  const preference = matchMedia(motionQuery);
  preference.addEventListener("change", update);
  window.addEventListener("motionchange", update);
  return () => {
    preference.removeEventListener("change", update);
    window.removeEventListener("motionchange", update);
  };
}

const posts = [
  ["Monday", "Butter croissants", "The first tray is out. Follow the scent of warm butter to the counter."],
  ["Tuesday", "Slow sourdough", "Yesterday’s starter, today’s crackling crust. Our country loaves are ready."],
  ["Wednesday", "Golden brioche", "A soft, golden braid for the middle of your week. Try it toasted."],
  ["Thursday", "Baguettes", "Listen for the crackle as our baguettes cool on the rack."],
  ["Friday", "Cinnamon buns", "We saved the center swirl for you. Warm buns are on the counter."],
  ["Saturday", "Berry tartlets", "Market berries and vanilla custard, tucked into a crisp pastry shell."],
  ["Sunday", "Focaccia", "Sunday lunch starts with rosemary, sea salt and a slice of focaccia."],
];

const slides = [
  ["Room to grow.", "Flexible workspace for small teams."],
  ["Out of space.", "The kitchen table only fits so many people."],
  ["A room by the day.", "Book a private workspace when the team needs it."],
  ["Start local.", "Our first customers are remote teams in the city."],
  ["Pay per visit.", "Day passes for teams. Steady bookings for hosts."],
  ["The next six rooms.", "Seed funding will open our first neighborhood hub."],
];

function Artwork({ slug, page }: { slug: Mission["slug"]; page: number }) {
  switch (slug) {
    case "website":
      return <StudioArtwork projects={page > 0} />;
    case "mobile":
      return <TrailArtwork elevation={page > 0} />;
    case "campaign": {
      const [day, bake, caption] = posts[page];
      return (
        <span className="mr-art mr-campaign">
          <span className="mr-brand">Corner Crumb</span>
          <span className="mr-stamp" aria-hidden="true">CC</span>
          <span>{day} · 7 am</span>
          <strong>{bake}</strong>
          <span>{caption}</span>
        </span>
      );
    }
    case "fix":
      return (
        <span className="mr-art mr-fix">
          <span className="mr-brand">checkout / cart.tsx</span>
          <strong>{page ? "Sequential requests" : "Parallel requests"}</strong>
          <code>{page ? "const cart = await getCart()\nconst quote = await getQuote()" : "const [cart, quote] = await\n  Promise.all([getCart(), getQuote()])"}</code>
          <span className="mr-trace" data-before={!!page}><span>Cart</span><span>Shipping</span></span>
        </span>
      );
    case "deck":
      return (
        <span className="mr-art mr-deck">
          <span className="mr-brand">Common Ground</span>
          <span className="mr-arches" aria-hidden="true" />
          <span>0{page + 1} / 06</span>
          <strong>{slides[page][0]}</strong>
          <span>{slides[page][1]}</span>
        </span>
      );
  }
}

function Deliverable({ mission, file, expand }: { mission: Mission; file: number; expand?: () => void }) {
  const [page, setPage] = useState(0);
  const { slug, files } = mission;
  const sample = samples[slug];
  const count = slug === "campaign" ? posts.length : slug === "deck" ? slides.length : 2;
  const back = { website: "Back to home", mobile: "Back to map", campaign: "First post", fix: "Show patch", deck: "First slide" };
  const action = page === count - 1 ? back[slug] : sample.action;
  const [title, ...lines] = file === 0 ? sample.notes : sample.review;
  return (
    <div className="mr-window" id="mr-preview" role="group" aria-label={`Preview of ${files[file]}`}>
      <div className="mr-chrome">
        <FileText size={15} aria-hidden="true" />
        <span>{files[file]}</span>
        <small>{expand ? "Sample output" : "File preview"}</small>
      </div>
      {file === 1 ? (
        <>
          <div className="mr-sample" aria-live={expand ? "off" : "polite"} aria-atomic="true">
            <Artwork key={page} slug={slug} page={page} />
          </div>
          <button type="button" className="mr-open" onClick={expand ?? (() => setPage((page + 1) % count))}>
            <span>{expand ? <>Open preview<span className="sr-only"> of {files[file]}</span></> : action}</span>
            <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
          </button>
        </>
      ) : (
        <article className="mr-notes">
          <small>{file === 0 ? "Project notes" : "Review notes"} / {mission.crew[file]}</small>
          <h4>{title}</h4>
          {lines.map(line => <p key={line}>{file === 2 && <Check aria-hidden="true" />}{line}</p>)}
        </article>
      )}
    </div>
  );
}

export function MissionLab() {
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState(0);
  const [playback, setPlayback] = useState<"idle" | "playing" | "paused">("idle");
  const [file, setFile] = useState(1);
  const [reviewed, setReviewed] = useState(false);
  const controls = useRef<HTMLDivElement>(null);
  const reduced = useSyncExternalStore(listenForMotion, still, serverStill);
  const mission = missions[index];
  const sample = samples[mission.slug];
  const playing = playback === "playing";

  function open(i: number, focus = false) {
    setStage(i);
    setPlayback("idle");
    if (focus) controls.current?.querySelectorAll("button")[i].focus({ preventScroll: true });
  }

  const choose = useCallback((i: number, initialStage = 0) => {
    setIndex(i);
    setPlayback("idle");
    setStage(initialStage);
    setFile(1);
    setReviewed(false);
  }, []);

  useEffect(() => {
    const room = document.getElementById("mission-workspace");
    const disclosure = room?.closest<HTMLDetailsElement>("details[data-mission-demo]");
    const sync = () => {
      const url = new URL(window.location.href);
      const found = missions.findIndex(item => item.slug === url.searchParams.get("mission"));
      if (disclosure) disclosure.open = found >= 0 || url.hash === "#mission-workspace";
      choose(Math.max(0, found), found >= 0 && url.searchParams.get("view") === "files" ? 2 : 0);
    };
    function revealHash() {
      if (window.location.hash === "#mission-workspace" && disclosure) {
        disclosure.open = true;
        room?.scrollIntoView({ block: "start" });
      }
    }
    function link(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target instanceof Element && event.target.closest<HTMLAnchorElement>("a[data-mission]");
      if (!target) return;
      const next = missions.findIndex(item => item.slug === target.dataset.mission);
      if (next < 0) return;
      const url = new URL(target.href);
      event.preventDefault();
      history.pushState(null, "", target.href);
      if (disclosure) disclosure.open = true;
      choose(next, url.searchParams.get("view") === "files" ? 2 : 0);
      room?.focus({ preventScroll: true });
      room?.scrollIntoView({ behavior: still() ? "instant" : "smooth", block: "start" });
    }
    function stopClosed() {
      if (disclosure && !disclosure.open) setPlayback("idle");
    }
    function stop() {
      if (still()) setPlayback("idle");
      else if (document.hidden) setPlayback(value => value === "playing" ? "paused" : value);
    }
    sync();
    const unsubscribe = listenForMotion(stop);
    document.addEventListener("click", link);
    document.addEventListener("visibilitychange", stop);
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", revealHash);
    disclosure?.addEventListener("toggle", stopClosed);
    return () => {
      unsubscribe();
      document.removeEventListener("click", link);
      document.removeEventListener("visibilitychange", stop);
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", revealHash);
      disclosure?.removeEventListener("toggle", stopClosed);
    };
  }, [choose]);

  useEffect(() => {
    document.querySelectorAll<HTMLAnchorElement>("#use-cases a[data-mission]").forEach(link => {
      if (link.dataset.mission === mission.slug) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  }, [mission.slug]);

  function changeMission(i: number) {
    const url = new URL(location.href);
    url.searchParams.set("mission", missions[i].slug);
    url.searchParams.delete("view");
    url.hash = "product";
    history.replaceState(null, "", url);
    choose(i);
  }

  function run() {
    if (stage === 2) choose(index);
    if (reduced) {
      if (stage < 2) open(stage + 1);
      return;
    }
    setPlayback(playing ? "paused" : "playing");
  }

  const RunIcon = playing ? Pause : stage === 2 ? ArrowCounterClockwise : reduced ? ArrowRight : Play;
  const label = playing ? "Pause" : stage === 2 ? "Replay" : reduced ? "Next stage" : playback === "paused" ? "Resume" : "Play";
  return (
    <section id="mission-workspace" className="mr-room" tabIndex={-1} aria-labelledby="mr-title"
      data-stage={stage} data-playback={playback}>
      <header className="mr-head">
        <div className="mr-identity">
          <span className="mr-mark"><Stack size={18} weight="fill" aria-hidden="true" /></span>
          <div><h2 id="mr-title">Mission Room</h2><p>Interactive sample</p></div>
        </div>
        <label className="mr-picker">
          <span>Project</span>
          <select aria-label="Example mission" value={index} onChange={event => changeMission(Number(event.target.value))}>
            {missions.map((item, i) => <option key={item.slug} value={i}>{caseTitles[item.slug]}</option>)}
          </select>
          <CaretDown size={13} aria-hidden="true" />
        </label>
        <button type="button" className="mr-play" onClick={run} aria-label={reduced ? label : `${label} walkthrough`}>
          <RunIcon size={14} weight="fill" aria-hidden="true" />
          <span>{label}<span className="mr-play-detail">{!reduced && " walkthrough"}</span></span>
        </button>
      </header>

      <div className="mr-controls" ref={controls} role="group" aria-label="Mission stages"
        onKeyDown={event => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          const current = Array.from(event.currentTarget.querySelectorAll("button")).indexOf(event.target as HTMLButtonElement);
          const next = { ArrowLeft: (current + 2) % 3, ArrowRight: (current + 1) % 3, Home: 0, End: 2 };
          if (!(event.key in next)) return;
          event.preventDefault();
          open(next[event.key as keyof typeof next], true);
        }}>
        {stages.map((title, i) => (
          <button type="button" key={title} aria-current={stage === i ? "step" : undefined}
            aria-controls="mr-stage-panel" onClick={() => open(i)}>
            <span>0{i + 1}</span>{title}
            {stage === i && playback !== "idle" && (
              <i aria-hidden="true" style={{ animationDuration: `${durations[i]}ms` }} onAnimationEnd={() => {
                if (!playing) return;
                setStage(i + 1);
                if (i === 1) setPlayback("idle");
              }} />
            )}
          </button>
        ))}
      </div>
      <div className="mr-desk" id="mr-stage-panel">
        <div className="mr-sheet" key={`${mission.slug}-${stage}`}>
          <p className="mr-kicker"><span>CASE / 0{index + 1}</span><span>{caseTitles[mission.slug]}</span></p>
          {stage === 0 ? (
            <>
              <h3 className="mr-brief-title">{mission.brief}<span>.</span></h3>
              <p className="mr-context">See how Nova splits this brief between specialists, then inspect what they hand back.</p>
              <div className="mr-sheet-bottom">
                <button className="mr-advance" type="button" onClick={() => open(1, true)}>
                  Send to Nova <ArrowRight size={16} aria-hidden="true" />
                </button>
                <p className="mr-count">03 specialists <span>·</span> 03 files</p>
              </div>
            </>
          ) : stage === 1 ? (
            <>
              <h3 className="mr-sheet-title">The handoff.</h3>
              <p className="mr-context">{sample.scope}</p>
              <ol className="mr-log">
                {mission.crew.map((name, i) => (
                  <li key={name}>
                    <span>0{i + 1}</span>
                    <div><strong>{name}</strong><p>{sample.tasks[i]}</p></div>
                  </li>
                ))}
              </ol>
              <div className="mr-sheet-bottom">
                <button type="button" className="mr-advance" onClick={() => { setFile(1); open(2, true); }}>
                  Inspect the files <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            <>
              <h3 className="mr-sheet-title">{mission.output}.</h3>
              <div className="mr-files" role="group" aria-label="Example deliverables">
                {mission.files.map((name, i) => (
                  <button key={name} type="button" aria-pressed={file === i} aria-controls="mr-preview" onClick={() => setFile(i)}>
                    <FileText size={17} aria-hidden="true" /><span>{name}</span><ArrowRight size={14} aria-hidden="true" />
                  </button>
                ))}
              </div>
              <div className="mr-sheet-bottom">
                <button type="button" className="mr-signoff" onClick={() => setReviewed(!reviewed)}>
                  <Check size={16} weight="bold" aria-hidden="true" />{reviewed ? "Reviewed · Undo" : "Mark sample reviewed"}
                </button>
              </div>
            </>
          )}
        </div>
        <div className="mr-board">
          <Deliverable key={`${mission.slug}-${stage === 2 ? file : "sample"}`} mission={mission} file={stage === 2 ? file : 1}
            expand={stage === 2 ? undefined : () => { setFile(1); open(2, true); }} />
        </div>
      </div>
      <div className="mr-bottom"><span>Sample only · No agents run</span><span>{reviewed ? "Review recorded" : "Brief → Handoffs → Files"}</span></div>
      <p className="sr-only" role="status" aria-atomic="true">
        {caseTitles[mission.slug]}. Step {stage + 1} of 3: {stages[stage]}.
        {stage === 2 && ` Previewing ${mission.files[file]}.`}{reviewed && " Sample marked reviewed."}
      </p>
    </section>
  );
}

export function CrewRoster({ novaPortrait }: { novaPortrait?: React.ReactNode } = {}) {
  const [index,setIndex] = useState(0);
  const person = crew[index];
  return (
    <div className="ac-roster">
      <div className="ac-roster-list" role="group" aria-label="Select a companion">
        {crew.map((p,i) => (
          <button type="button" aria-pressed={index===i} onClick={() => setIndex(i)} key={p.id}>
            <span className="ac-micro">0{i+1}</span><strong>{p.name}</strong><span>{p.role}</span><ArrowRight size={17} aria-hidden="true" />
          </button>
        ))}
      </div>
      <article className="ac-dossier" aria-live="polite" key={person.id}>
        <div className="ac-dossier-image" data-companion={person.id}>
          {person.id === "nova" && novaPortrait ? novaPortrait : (
            <Image src={`/companions/${person.id}.svg`} alt="" width={240} height={240} loading="lazy" unoptimized />
          )}
        </div>
        <div className="ac-dossier-caption"><p className="ac-micro">COMPANION / 0{index+1}</p><h3>{person.name}</h3><strong>{person.role}</strong><p>{person.note}</p></div>
      </article>
    </div>
  );
}
