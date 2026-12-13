"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

const crew = ["rhea", "sana", "nova", "lina", "kofi"] as const;
const benefits = [
  ["Brief it once", "Tell Nova what you want to make. It turns your brief into tasks for the team."],
  ["Stop chasing handoffs", "Design, development, and review happen together, without you passing work from one agent to the next."],
  ["Keep the work together", "The brief, project chat, and files stay in one place, so you can pick up where you left off."],
  ["Decide what ships", "Preview the result or compare proposed edits, then choose what to keep."],
] as const;

export function CompanionBenefits() {
  const section = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const cards = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const root = section.current, stage = panel.current, list = cards.current;
    if (!root || !stage || !list || !("IntersectionObserver" in window)) return;

    const mode = matchMedia("(min-width: 900px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)");
    let visible = false, frame = 0, previous = -1;
    let travel = 1, pin = 0;
    const unit = (n: number) => Math.max(0, Math.min(1, n));
    const ease = (n: number) => { const q = unit(n); return q * q * (3 - 2 * q); };

    function draw() {
      frame = 0;
      if (!mode.matches || !visible) return;
      const top = root!.getBoundingClientRect().top;
      const p = unit((pin - top) / travel);
      if (Math.abs(previous - p) < 0.0004 && p !== 0 && p !== 1) return;
      previous = p;
      stage!.style.setProperty("--cb-spread", ease(p / .38).toFixed(4));
      crew.forEach((_, i) => {
        stage!.style.setProperty("--cb-rise-" + i, ease((p + .065 - i * .053) / .40).toFixed(4));
      });
      Array.from(list!.children).forEach((card, i) => {
        (card as HTMLElement).style.setProperty("--cb-reveal", ease((p - .15 - i * .174) / .23).toFixed(4));
      });
    }

    function queue() { if (!frame && visible && mode.matches) frame = requestAnimationFrame(draw); }

    function measure() {
      if (!mode.matches) { delete root!.dataset.cbMotion; previous = -1; return; }
      root!.dataset.cbMotion = "on";
      pin = Number.parseFloat(getComputedStyle(stage!).top) || 0;
      travel = Math.max(1, root!.offsetHeight - stage!.offsetHeight);
      previous = -1;
      queue();
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) { measure(); queue(); }
    }, { rootMargin: "40px" });
    observer.observe(root);
    measure();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", measure, { passive: true });
    mode.addEventListener("change", measure);
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", measure);
      mode.removeEventListener("change", measure);
    };
  }, []);

  return (
    <section id="benefits" className="cb-section" aria-labelledby="cb-title" ref={section}>
      <div className="cb-panel" ref={panel}>
        <header className="cb-intro">
          <h2 id="cb-title">Here are the<br />benefits you get</h2>
          <p>Give your team the goal. Let them handle the handoffs while you stay in control of the result.</p>
        </header>
        <div className="cb-scene">
          <picture className="cb-branch" aria-hidden="true">
            <source media="(max-width: 780px)" srcSet="/hero-companions/benefits-bough-small.webp" />
            <Image src="/hero-companions/benefits-bough.webp" width={1920} height={263} alt="" unoptimized />
          </picture>
          <div className="cb-crew" aria-hidden="true">
            {crew.map((slug) => (
              <div key={slug} className={"cb-portrait cb-" + slug}>
                <Image src={`/hero-companions/${slug}.webp`} width={720} height={720} alt="" unoptimized />
              </div>
            ))}
          </div>
          <ol className="cb-cards" ref={cards} aria-label="Benefits of working with Agent Company">
            {benefits.map(([title, copy], index) => (
              <li key={title}>
                <span className="cb-num" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <div className="cb-copy"><h3>{title}</h3><p>{copy}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
