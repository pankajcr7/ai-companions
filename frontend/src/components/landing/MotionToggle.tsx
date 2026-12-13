"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Pause, Play } from "@phosphor-icons/react";

const KEY = "landing-motion";
const EVENT = "motionchange";
const REDUCED = "(prefers-reduced-motion: reduce)";

// The page-wide flag is data-motion="off" on <html>: CSS animations pause on it and the 3D scenes read it each frame.
const isOff = () => document.documentElement.dataset.motion === "off";
const subscribe = (onChange: () => void) => {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
};
const systemReduced = () => window.matchMedia(REDUCED).matches;
const subscribeSystem = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
function setMotion(off: boolean, remember: boolean) {
  if (off) document.documentElement.dataset.motion = "off";
  else delete document.documentElement.dataset.motion;
  if (remember) {
    try {
      localStorage.setItem(KEY, off ? "off" : "on");
    } catch {}
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Turns all the page's motion off and on, and remembers the choice. */
export function MotionToggle({ className = "" }: { className?: string }) {
  const off = useSyncExternalStore(subscribe, isOff, () => false);
  const reduced = useSyncExternalStore(subscribeSystem, systemReduced, () => false);
  useEffect(() => {
    try {
      if (localStorage.getItem(KEY) === "off") setMotion(true, false);
    } catch {}
  }, []);
  return (
    <button
      type="button"
      onClick={() => setMotion(!off, true)}
      disabled={reduced}
      title={reduced ? "Motion is reduced by your device settings" : undefined}
      aria-pressed={off || reduced}
      className={`inline-flex items-center gap-2 rounded-full border border-cream/20 bg-night/60 px-3 py-1.5 text-xs font-medium text-cream/80 backdrop-blur-sm transition-colors hover:text-cream ${className}`}
    >
      {off && !reduced ? <Play size={12} weight="fill" aria-hidden="true" /> : <Pause size={12} weight="fill" aria-hidden="true" />}
      {reduced ? "Reduced motion" : off ? "Play motion" : "Pause motion"}
    </button>
  );
}
