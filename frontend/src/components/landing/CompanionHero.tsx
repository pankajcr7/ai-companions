"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight } from "@phosphor-icons/react";
import { hopCompanion } from "./companion-hop";

const crew = [
  { slug: "rhea", name: "Rhea", role: "Video", line: "Turns a brief into a motion piece or a tighter cut.", href: "#motion-graphics" },
  { slug: "sana", name: "Sana", role: "Websites", line: "Builds the pages and frontends people use.", href: "#full-stack" },
  { slug: "nova", name: "Nova", role: "Team lead", line: "Turns your idea into a plan and brings the right teammates together.", href: "#product" },
  { slug: "lina", name: "Lina", role: "Images", line: "Develops the visual direction and creates imagery for it.", href: "#product" },
  { slug: "kofi", name: "Kofi", role: "Apps", line: "Builds the APIs and logic behind working apps.", href: "#mobile-apps" },
] as const;

const outputs = [
  ["Websites", "#full-stack"], ["Videos", "#motion-graphics"], ["Images", "#product"], ["Apps", "#mobile-apps"],
] as const;

export function CompanionHero() {
  const [selected, setSelected] = useState(2);
  const [hovered, setHovered] = useState<number | null>(null);
  const rootRef = useRef<HTMLElement>(null);
  const portraitRow = useRef<HTMLDivElement>(null);
  const active = hovered ?? selected;
  const companion = crew[active];

  useEffect(() => {
    const hero = rootRef.current;
    const row = portraitRow.current;
    if (!hero || !row || !("IntersectionObserver" in window)) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const wide = matchMedia("(min-width: 820px)");
    let inView = false;
    let frame = 0;
    const draw = () => {
      frame = 0;
      if (!inView || motion.matches || !wide.matches) {
        row.style.removeProperty("--kh-dock");
        row.style.removeProperty("--kh-fan");
        return;
      }
      const top = hero.getBoundingClientRect().top;
      const progress = Math.max(0, Math.min(1, (-top + 12) / 510));
      row.style.setProperty("--kh-dock", progress.toFixed(3));
      row.style.setProperty("--kh-fan", (1 - progress).toFixed(3));
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(draw); };
    const watch = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) hero.dataset.khEntered = "true";
      queue();
    }, { rootMargin: "32px" });
    watch.observe(row);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue, { passive: true });
    motion.addEventListener("change", queue);
    wide.addEventListener("change", queue);
    return () => {
      watch.disconnect();
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      motion.removeEventListener("change", queue);
      wide.removeEventListener("change", queue);
    };
  }, []);

  return (
    <section className="kh-hero" ref={rootRef} aria-labelledby="sl-hero-title">
      <div className="sl-wrap kh-content">
        <p className="kh-eyebrow">Your AI team for creative and technical work</p>
        <h1 id="sl-hero-title">
          <span>Make anything</span>{" "}
          <span className="kh-title-line">with <span className="kh-brand-chip" aria-hidden="true"><svg viewBox="0 0 40 40" fill="none">
            <rect x="7" y="12" width="26" height="16" rx="8" fill="white" />
            <circle cx="16" cy="20" r="2.65" fill="#111" /><circle cx="24" cy="20" r="2.65" fill="#111" />
          </svg></span> Agent Company</span>
        </h1>
        <nav className="kh-outputs" aria-label="What you can make">
          {outputs.map(([label, href]) => <a href={href} key={label}>{label}</a>)}
        </nav>
        <div className="kh-actions">
          <a href="/sign-up" className="sl-btn">Create your team <ArrowUpRight size={17} aria-hidden="true" /></a>
          <a href="#product" className="kh-secondary">Explore capabilities <ArrowDown size={15} aria-hidden="true" /></a>
        </div>
      </div>
      <div className="sl-wrap kh-stage">
        <div className="kh-portraits" ref={portraitRow} role="group" aria-label="Meet the AI companions"
          onPointerLeave={() => setHovered(null)}>
          {crew.map((agent,i) => (
            <div className={`kh-slot kh-slot-${agent.slug}`} key={agent.slug}>
              <button type="button" className="kh-agent" aria-label={`${agent.name}, ${agent.role}`} aria-pressed={selected === i}
                aria-controls="kh-identity" data-featured={active === i}
                onPointerEnter={event => {
                  if (event.pointerType === "mouse" || event.pointerType === "pen") {
                    setHovered(i);
                    hopCompanion(event.currentTarget, i % 2 ? 1 : -1);
                  }
                }}
                onFocus={event => {
                  setHovered(i);
                  if (event.currentTarget.matches(":focus-visible")) hopCompanion(event.currentTarget, i % 2 ? 1 : -1);
                }} onBlur={() => setHovered(null)}
                onClick={() => { setSelected(i); setHovered(null); }}>
                <span className="kh-sprite">
                  <Image src={`/hero-companions/${agent.slug}.webp`} alt="" width={720} height={720}
                    preload={agent.slug === "nova"} loading={agent.slug === "nova" ? undefined : "eager"} data-companion-hop unoptimized />
                </span>
                <span className="kh-portrait-name" aria-hidden="true">{agent.name}</span>
              </button>
            </div>
          ))}
        </div>
        <div className="kh-dock">
          <div className="kh-dock-label"><span aria-hidden="true">05</span><p>Meet the companions</p></div>
          <div id="kh-identity" className="kh-identity" aria-live="polite" aria-atomic="true">
            <p><strong>{companion.name}</strong><span>{companion.role}</span></p>
            <p className="kh-line">{companion.line}</p>
          </div>
          <a href={companion.href} className="kh-dock-link">Explore <ArrowUpRight size={15} aria-hidden="true" /></a>
        </div>
      </div>
    </section>
  );
}
