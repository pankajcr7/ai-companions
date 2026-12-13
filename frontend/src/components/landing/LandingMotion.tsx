"use client";

import { useEffect } from "react";

/** Content, disclosure navigation and the film work before hydration. */
export function LandingMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".ac-landing");
    if (!root) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const menu = root.querySelector<HTMLDetailsElement>("[data-ac-menu]");
    const video = root.querySelector<HTMLVideoElement>("#ac-product-film");
    const campaign = root.querySelector<HTMLDetailsElement>(".ac-sample-screening");
    const playControl = root.querySelector<HTMLButtonElement>("[data-ac-film-play]");
    const chapters = root.querySelector<HTMLElement>("[data-ac-film-chapters]");
    const error = root.querySelector<HTMLElement>("[data-ac-video-error]");
    const nodes = root.querySelectorAll<HTMLElement>("[data-ac-reveal]");
    const observer = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.setAttribute("data-ac-visible", "");
        observer?.unobserve(target);
      }
    }, { rootMargin: "0px 0px -6% 0px" }) : null;

    const configure = () => {
      const paused = reduced.matches || document.documentElement.dataset.motion === "off";
      observer?.disconnect();
      root.toggleAttribute("data-ac-motion", !!observer && !paused);
      if (paused || !observer) return;
      nodes.forEach(node => {
        if (node.hasAttribute("data-ac-visible")) return;
        if (node.getBoundingClientRect().top < innerHeight * .94) node.setAttribute("data-ac-visible", "");
        else observer.observe(node);
      });
    };
    const closeMenu = (event: Event) => {
      if (!menu?.open || !(event.target instanceof Element)) return;
      if (!menu.contains(event.target) || (event.type === "click" && event.target.closest("a"))) menu.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menu?.open) {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    };
    const playFilm = (event: MouseEvent) => {
      if (!video || video.error || !(event.target instanceof Element)) return;
      const chapter = event.target.closest<HTMLButtonElement>("[data-ac-film-time]");
      const starter = event.target.closest<HTMLAnchorElement>("[data-ac-film-start]");
      if (!chapter && (!starter || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
      const time = Number(chapter?.dataset.acFilmTime ?? 0);
      if (Number.isFinite(time)) video.currentTime = time;
      void video.play().catch(() => { /* Keep native playback controls if play is declined. */ });
    };
    const pauseClosed = () => {
      if (!campaign?.open) campaign?.querySelector("video")?.pause();
    };
    const unavailable = () => {
      if (error && video) {
        error.hidden = false;
        video.controls = false;
        if (chapters) chapters.hidden = true;
        if (playControl) playControl.hidden = true;
      }
    };
    if (video?.error) unavailable();
    else if (video) {
      if (chapters) chapters.hidden = false;
      if (playControl) playControl.hidden = false;
    }
    root.addEventListener("click", playFilm);
    campaign?.addEventListener("toggle", pauseClosed);
    configure();
    video?.addEventListener("error", unavailable);
    document.addEventListener("click", closeMenu);
    document.addEventListener("focusin", closeMenu);
    document.addEventListener("keydown", escape);
    reduced.addEventListener("change", configure);
    window.addEventListener("motionchange", configure);
    return () => {
      observer?.disconnect();
      root.removeEventListener("click", playFilm);
      campaign?.removeEventListener("toggle", pauseClosed);
      video?.removeEventListener("error", unavailable);
      document.removeEventListener("click", closeMenu);
      document.removeEventListener("focusin", closeMenu);
      document.removeEventListener("keydown", escape);
      reduced.removeEventListener("change", configure);
      window.removeEventListener("motionchange", configure);
      root.removeAttribute("data-ac-motion");
    };
  }, []);
  return null;
}
