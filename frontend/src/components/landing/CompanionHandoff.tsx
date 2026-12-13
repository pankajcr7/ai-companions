"use client";

import { Fragment, useEffect, useRef } from "react";

const scenes = [
  { id: "nova", words: ["Make"], ink: [.10], depart: .01, arrive: .28, turn: -8, drift: -22 },
  { id: "sana", words: ["websites,"], ink: [.29], depart: .08, arrive: .40, turn: 12, drift: -100 },
  { id: "rhea", words: ["motion", "graphics", "videos,"], ink: [.41, .46, .51], depart: .18, arrive: .58, turn: -13, drift: -79 },
  { id: "kofi", words: ["mobile", "apps,"], ink: [.62, .69], depart: .30, arrive: .76, turn: 14, drift: 93 },
  { id: "lina", lead: "and", words: ["images."], ink: [.84], depart: .40, arrive: .93, turn: 10, drift: 68 },
] as const;

const SIZE = 128;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const fade = (n: number) => { const x = clamp(n); return x * x * (3 - 2 * x); };
const glide = (n: number) => n * n * n * (10 + n * (-15 + 6 * n));
const lerp = (a: number, b: number, mix: number) => a + (b - a) * mix;

function Art({ id, className }: { id: string; className: string }) {
  return <span aria-hidden="true" className={className} style={{ backgroundImage: `url("/hero-companions/${id}.webp")` }} />;
}

export function CompanionHandoff() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const heroSprites = scenes.map(({ id }) => document.querySelector<HTMLElement>(`.kh-slot-${id} .kh-sprite`));
    const slots = Array.from(section.querySelectorAll<HTMLElement>(".kt-slot"));
    const flying = Array.from(section.querySelectorAll<HTMLElement>(".kt-fly"));
    const words = Array.from(section.querySelectorAll<HTMLElement>("[data-kt-ink]"));
    if (slots.length !== scenes.length || flying.length !== scenes.length) return;
    type Pose = { x: number; y: number; size: number };
    let ticker = 0;
    let origins: Pose[] | null = null;
    let destinations: Pose[] = [];
    let inputDirty = true;
    let geometryDirty = true;
    let target = 0;
    let progress = 0;
    let lastTime = 0;
    let lastPaint = -1;
    let scrollAtLaunch = 0;
    let scroll = 0;
    let stageLeft = 0;
    let stageTop = 0;
    let narrow = false;

    function restoreHero() {
      heroSprites.forEach(sprite => {
        sprite?.classList.remove("kt-transferring");
        sprite?.style.removeProperty("--kt-source");
      });
    }
    function draw(now: number) {
      ticker = 0;
      if (!section || !stage) return;
      if (motion.matches) {
        delete section.dataset.ktMotion;
        delete section.dataset.ktProgress;
        origins = null;
        lastPaint = -1;
        lastTime = 0;
        restoreHero();
        return;
      }

      const first = section.dataset.ktMotion !== "on";
      if (first) section.dataset.ktMotion = "on";
      const measure = geometryDirty || first;
      const read = inputDirty || measure;
      if (read) {
        // Keep layout reads together; tail frames only update visual properties.
        const area = section.getBoundingClientRect();
        const bounds = stage.getBoundingClientRect();
        const viewport = window.innerHeight;
        scroll = window.scrollY;
        stageLeft = bounds.left;
        stageTop = bounds.top;
        narrow = window.innerWidth < 690;
        const start = Math.max(0, Math.min(viewport * (narrow ? .73 : .82), area.top + scroll - 110));
        const hold = Math.max(0, area.height - bounds.height);
        target = clamp((start - area.top) / Math.max(1, start + hold * .83));
        if (measure) {
          destinations = slots.map(slot => {
            const rect = slot.getBoundingClientRect();
            return {
              x: rect.left - stageLeft + rect.width / 2,
              y: rect.top - stageTop + rect.height / 2,
              size: rect.width,
            };
          });
        }
        if (first) progress = target;
        inputDirty = geometryDirty = false;
      }

      // Smooth wheel and touch input without changing native scroll or adding a bounce.
      const dt = lastTime ? Math.min(40, Math.max(0, now - lastTime)) : 1000 / 60;
      progress = lerp(progress, target, -Math.expm1(-dt / 49));
      if (Math.abs(target - progress) < .00035) progress = target;
      const isFlying = progress > 0 && progress < 1;
      if (isFlying && (!origins || measure)) {
        scrollAtLaunch = scroll;
        origins = heroSprites.map((sprite, i) => {
          const source = sprite?.getBoundingClientRect();
          if (source && source.width > 0) {
            return { x: source.left + source.width / 2, y: source.top + source.height / 2, size: source.width };
          }
          return {
            x: stageLeft + destinations[i].x + scenes[i].drift * (narrow ? .28 : .72),
            y: innerHeight * (.66 + i * .025),
            size: Math.min(narrow ? 105 : 200, innerWidth * .26),
          };
        });
      }

      if (progress !== lastPaint || (isFlying && read) || measure) {
        section.dataset.ktProgress = progress.toFixed(3);
        words.forEach(word => {
          const at = Number(word.dataset.ktInk) || 0;
          word.style.setProperty("--kt-ink", fade((progress - at + .075) / .15).toFixed(3));
        });

        scenes.forEach((scene, i) => {
          const sprite = heroSprites[i];
          const icon = slots[i];
          const copy = flying[i];
          const part = clamp((progress - scene.depart) / (scene.arrive - scene.depart));
          const carry = fade(part / .19);
          sprite?.classList.toggle("kt-transferring", part > 0);
          if (part > 0) sprite?.style.setProperty("--kt-source", (1 - carry).toFixed(3));
          else sprite?.style.removeProperty("--kt-source");
          // Both layers have identical geometry at the swap, so a landed portrait won't ghost.
          if (!isFlying || !origins || part === 1) {
            copy.style.opacity = "0";
            icon.style.setProperty("--kt-in", part === 1 ? "1" : "0");
            return;
          }
          const a = origins[i], b = destinations[i];
          const path = glide(part);
          const bow = Math.sin(Math.PI * path);
          // Follow the outgoing hero at lift-off; release into a floating arc.
          const x = lerp(a.x - stageLeft, b.x, path) + bow * scene.drift * (narrow ? .22 : .66);
          const y = lerp(a.y - stageTop - (scroll - scrollAtLaunch), b.y, path) - bow * (narrow ? 30 : 68);
          const scale = lerp(a.size, b.size, path) / SIZE;
          copy.style.transform = `translate3d(${(x - SIZE / 2).toFixed(3)}px,${(y - SIZE / 2).toFixed(3)}px,0) rotate(${(scene.turn * bow).toFixed(3)}deg) scale(${scale.toFixed(5)})`;
          copy.style.opacity = carry.toFixed(3);
          icon.style.setProperty("--kt-in", "0");
        });
        lastPaint = progress;
      }
      if (progress === 0) origins = null;
      lastTime = progress !== target ? now : 0;
      if (lastTime) queue();
    }
    function queue() {
      if (!ticker) ticker = window.requestAnimationFrame(draw);
    }
    function onScroll() {
      inputDirty = true;
      queue();
    }
    function onResize() {
      geometryDirty = true;
      queue();
    }
    const layoutObserver = new ResizeObserver(onResize);
    layoutObserver.observe(stage);
    const title = section.querySelector(".kt-title");
    if (title) layoutObserver.observe(title);
    document.fonts.addEventListener("loadingdone", onResize);
    queue();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    motion.addEventListener("change", onResize);
    return () => {
      cancelAnimationFrame(ticker);
      layoutObserver.disconnect();
      document.fonts.removeEventListener("loadingdone", onResize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      motion.removeEventListener("change", onResize);
      restoreHero();
    };
  }, []);

  return (
    <section className="kt-section" id="companion-transition" ref={sectionRef} aria-labelledby="kt-title">
      <div className="kt-stage" ref={stageRef}>
        <h2 className="kt-title" id="kt-title">
          {scenes.map((scene, i) => (
            <Fragment key={scene.id}>
              {i > 0 && " "}
              <span className="kt-phrase">
              {"lead" in scene && <><span data-kt-ink={.755}>{scene.lead}</span>{" "}</>}
              <span className="kt-pair"><Art id={scene.id} className="kt-slot" />{" "}<span data-kt-ink={scene.ink[0]}>{scene.words[0]}</span></span>
              {scene.words.slice(1).map((word, n) => <Fragment key={word}>{" "}<span data-kt-ink={scene.ink[n + 1]}>{word}</span></Fragment>)}
              </span>
            </Fragment>
          ))}
        </h2>
        <div className="kt-flight-deck" aria-hidden="true">
          {scenes.map(scene => <Art key={scene.id} id={scene.id} className="kt-fly" />)}
        </div>
      </div>
    </section>
  );
}
