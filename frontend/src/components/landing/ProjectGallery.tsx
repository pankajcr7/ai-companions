"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Check } from "@phosphor-icons/react";

const chapters = [
  { name: "Brief", copy: "Build a website for my architecture studio.", note: "You describe the project", tile: "site", target: "full-stack" },
  { name: "Build", copy: "Generate campaign imagery from a brief.", note: "Your team makes the work", tile: "campaign", target: "image-generation" },
  { name: "Review", copy: "Preview an animation before you export it.", note: "You review the result", tile: "deck", target: "motion-graphics" },
] as const;

const artwork = [
  { tile: "campaign", target: "image-generation", asset: "crumb", name: "Corner Crumb", line: "Fresh from the oven.", kind: "Campaign imagery", order: "02", alt: "Golden layered croissants in an editorial bakery photograph" },
  { tile: "site", target: "full-stack", asset: "stillform", name: "Stillform", line: "Built for belonging.", kind: "Website design", order: "01", alt: "A low stone house lit from within on a dark coast" },
  { tile: "deck", target: "motion-graphics", asset: "ground", name: "Common Ground", line: "Room to grow.", kind: "Motion design style frame", order: "03", alt: "A sculptural chrome ribbon over dark stone" },
] as const;

export function ProjectGallery() {
  const [active, setActive] = useState(0);
  const gallery = useRef<HTMLDivElement>(null);
  const chapter = chapters[active];

  useEffect(() => {
    const root = gallery.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const wide = matchMedia("(min-width: 850px) and (pointer: fine)");
    let nearby = false;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!nearby || motion.matches || !wide.matches || document.documentElement.dataset.motion === "off") {
        root.style.removeProperty("--sf-travel");
        return;
      }
      const { top, height } = root.getBoundingClientRect();
      const distance = Math.max(-25, Math.min(25, (innerHeight * .55 - top - height * .37) * .075));
      root.style.setProperty("--sf-travel", `${distance.toFixed(1)}px`);
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new IntersectionObserver(([entry]) => {
      nearby = entry.isIntersecting;
      if (nearby) root.dataset.galleryEntered = "true";
      queue();
    }, { rootMargin: "32px" });
    observer.observe(root);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue, { passive: true });
    window.addEventListener("motionchange", queue);
    motion.addEventListener("change", queue);
    wide.addEventListener("change", queue);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      window.removeEventListener("motionchange", queue);
      motion.removeEventListener("change", queue);
      wide.removeEventListener("change", queue);
      root.style.removeProperty("--sf-travel");
    };
  }, []);

  return (
    <div ref={gallery} className="sf-gallery" data-chapter={chapter.tile}>
      <div className="sf-gallery-tiles">
        {artwork.map(({ tile, target, asset, name, line, order, kind, alt }) => (
          <div key={tile} className={`sf-gallery-slot sf-slot-${tile}`}>
            <a href={`#${target}`} className={`sf-tile sf-tile-${tile}`}
              data-selected={chapter.tile === tile} aria-label={`Explore the ${name} example`}>
              <figure className="sf-shot">
                <div className="sf-shot-media">
                  <Image src={`/gallery/${asset}.webp`} alt={alt} fill preload={tile === "site"} unoptimized
                    sizes="(max-width: 690px) 90vw, (max-width: 1050px) 32vw, 420px" />
                </div>
                <span className="sf-shot-id" aria-hidden="true">STUDY / {order}</span>
                <figcaption className="sf-shot-caption">
                  <span>{name}</span><strong>{line}</strong>
                </figcaption>
              </figure>
              <div className="sf-tile-label"><span>{kind}</span><ArrowUpRight size={16} aria-hidden="true" /></div>
            </a>
          </div>
        ))}
      </div>
      <div className="sf-prompt">
        <span className="sf-prompt-mark" aria-hidden="true">{active === 2 ? <Check size={19} weight="bold" /> : <span>0{active + 1}</span>}</span>
        <div className="sf-prompt-content" aria-live="polite" aria-atomic="true">
          <small>{chapter.note}</small>
          <span key={chapter.name}>{chapter.copy}</span>
        </div>
        <a href={`#${chapter.target}`} aria-label={`Open the ${chapter.name.toLowerCase()} sample`}><ArrowDownRight size={20} aria-hidden="true" /></a>
      </div>
      <div className="sf-chapters" role="group" aria-label="Project workflow">
        {chapters.map(({ name }, index) => (
          <button type="button" key={name} aria-pressed={active === index} onClick={() => setActive(index)}><span>0{index + 1}</span>{name}</button>
        ))}
      </div>
    </div>
  );
}
