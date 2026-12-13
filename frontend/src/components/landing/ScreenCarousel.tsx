"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play } from "@phosphor-icons/react";

const cases = [
  { id: "pizza", name: "Pizza delivery", brand: "Slice Rush", color: "#a82a24", wash: "#f9e6dc" },
  { id: "dental", name: "Dental care", brand: "Mint Dental", color: "#176752", wash: "#dff1e7" },
  { id: "hotel", name: "Boutique stays", brand: "Slowstay", color: "#85452f", wash: "#f4e8dc" },
  { id: "fitness", name: "Fitness", brand: "Volt Club", color: "#3e38a3", wash: "#e8e8ff" },
  { id: "furniture", name: "Furniture", brand: "Honeywood", color: "#693f7a", wash: "#efe5f3" },
] as const;

const count = cases.length;
const interval = 2000;

export function ScreenCarousel({ kind }: { kind: "web" | "app" }) {
  const root = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(false);
  const [hover, setHover] = useState(false);
  const [reduce, setReduce] = useState(true);
  const [tabVisible, setTabVisible] = useState(false);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const current = cases[index];
  const file = "/workbench/examples/" + kind + "-" + current.id + ".webp";
  const device = kind === "web" ? "website" : "mobile app";
  const alt = current.brand + " " + device + " design";
  const running = playing && visible && !hover && !reduce && tabVisible;

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReduce(motion.matches);
    const syncVisibility = () => setTabVisible(!document.hidden);
    syncMotion();
    syncVisibility();
    motion.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncVisibility);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= .35), { threshold: [.35] });
    if (root.current) observer.observe(root.current);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    // Fetch the next two before the current slide finishes so the swap doesn't flash.
    for (const offset of [1, 2]) {
      const preload = new window.Image();
      preload.src = "/workbench/examples/" + kind + "-" + cases[(index + offset) % count].id + ".webp";
      void preload.decode().catch(() => {});
    }
  }, [index, kind, visible]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      setDirection(1);
      setIndex(n => (n + 1) % count);
    }, interval);
    return () => window.clearTimeout(timer);
  }, [index, running]);

  function change(next: number, sign: number) {
    setPlaying(false);
    setDirection(sign);
    setIndex((next + count) % count);
  }

  function onKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const sign = event.key === "ArrowLeft" ? -1 : 1;
    change(index + sign, sign);
  }

  return (
    <div className="cs-carousel" role="region" aria-roledescription="carousel" aria-label={kind === "web" ? "Website designs" : "Mobile app designs"}
      ref={root} data-running={running} data-kind={kind} onKeyDown={onKeys}
      onFocusCapture={event => {
        if (!(event.target instanceof HTMLElement) || !event.target.closest("[data-carousel-rotation]")) setPlaying(false);
      }}
      style={{ "--cs-show-color": current.color, "--cs-show-wash": current.wash, "--cs-show-from": direction * 10 + "px", "--cs-show-ms": interval + "ms" } as CSSProperties}>
      <div className="cs-carousel-head">
        <span aria-live={running ? "off" : "polite"}><i aria-hidden="true" /> <strong>{current.name}</strong><small>{index + 1} / {count}</small></span>
        <div className="cs-carousel-controls">
          {!reduce && <button data-carousel-rotation type="button" aria-label={playing ? "Pause automatic slides" : "Play automatic slides"} onClick={() => setPlaying(value => !value)}>{playing ? <Pause size={15} weight="fill" aria-hidden="true" /> : <Play size={15} weight="fill" aria-hidden="true" />}</button>}
          <button type="button" aria-label="Previous example" onClick={() => change(index - 1, -1)}><ArrowLeft size={17} aria-hidden="true" /></button>
          <button type="button" aria-label="Next example" onClick={() => change(index + 1, 1)}><ArrowRight size={17} aria-hidden="true" /></button>
        </div>
      </div>
      <div className="cs-carousel-frame" onPointerEnter={event => { if (event.pointerType === "mouse") setHover(true); }} onPointerLeave={() => setHover(false)}
        onTouchStart={event => { const touch = event.touches[0]; pointer.current = touch ? {x:touch.clientX,y:touch.clientY} : null; suppressClick.current = false; }}
        onTouchEnd={event => { const touch = event.changedTouches[0], previous = pointer.current; pointer.current = null;
          if (!touch || !previous) return;
          const x = touch.clientX - previous.x, y = touch.clientY - previous.y;
          if (Math.abs(x) < 40 || Math.abs(x) < Math.abs(y) * 1.4) return;
          const sign = x > 0 ? -1 : 1;
          suppressClick.current = true;
          change(index + sign, sign);
        }}>
        <a href={file} target="_blank" rel="noreferrer" aria-label={"View full size: " + alt} onClick={event => { if (suppressClick.current && event.detail > 0) event.preventDefault(); suppressClick.current = false; }}>
          <Image key={file} src={file} alt={alt} width={1200} height={800} loading="eager" unoptimized draggable={false} />
          <span aria-hidden="true"><ArrowUpRight size={15} /> View full size</span>
        </a>
        <div className="cs-carousel-progress" aria-hidden="true">{running && <i key={index} />}</div>
      </div>
      <div className="cs-carousel-picks" role="group" aria-label="Pick an example">
        {cases.map((item, i) => <button key={item.id} type="button" aria-pressed={index === i} onClick={() => change(i, i >= index ? 1 : -1)}>{item.name}</button>)}
      </div>
    </div>
  );
}
