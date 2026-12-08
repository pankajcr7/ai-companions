import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import ffmpegPath from "ffmpeg-static";

// How the team "watches" a video: its length, size, frame rate and sound, and a few frames as pictures.
const FRAMES = 6;
const ffmpeg = ffmpegPath as unknown as string | null;

function run(args: string[]): Promise<string> {
  return new Promise((resolve) => {
    if (!ffmpeg) return resolve("");
    // ffmpeg reports a file's details on stderr, and exits with an error when only asked to describe it.
    execFile(ffmpeg, ["-hide_banner", ...args], { timeout: 30_000, maxBuffer: 4 * 1024 * 1024 }, (_err, _out, stderr) => resolve(String(stderr)));
  });
}

type Info = { duration: number; width: number; height: number; fps: number | null; sound: boolean };

export function parseInfo(report: string): Info | null {
  const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(report);
  const size = /Video:.*?\b(\d{2,5})x(\d{2,5})\b/.exec(report);
  if (!d || !size) return null;
  const duration = Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]);
  if (!(duration > 0)) return null;
  const fps = /(\d+(?:\.\d+)?) fps/.exec(report);
  // Phone videos are often stored sideways with a rotation to apply when shown.
  const turned = /rotation of -?(90|270)/.test(report) || /rotate\s*:\s*(90|270)/.test(report);
  const [w, h] = [Number(size[1]), Number(size[2])];
  return { duration, width: turned ? h : w, height: turned ? w : h, fps: fps ? Number(fps[1]) : null, sound: /Stream #\d+:\d+.*Audio:/.test(report) };
}

/** A video's details and up to six frames spread across it, for a companion to look at. Never throws. */
export async function lookAtVideo(data: Buffer, name: string): Promise<{ text: string; images: { mime: string; data: string }[] }> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "video-look-"));
  try {
    const input = path.join(dir, `input${path.extname(name).toLowerCase() || ".mp4"}`);
    await writeFile(input, data);
    const info = parseInfo(await run(["-i", input]));
    if (!info) return { text: `${name}: couldn't read this video (it may be damaged or in an unusual format).`, images: [] };
    const times = Array.from({ length: FRAMES }, (_, i) => (info.duration * (i + 0.5)) / FRAMES);
    const images: { mime: string; data: string }[] = [];
    const shown: number[] = [];
    for (const [i, t] of times.entries()) {
      const out = path.join(dir, `frame${i}.jpg`);
      await run(["-loglevel", "error", "-ss", t.toFixed(2), "-i", input, "-frames:v", "1", "-vf", "scale='min(640,iw)':-2", "-q:v", "5", out]);
      const frame = await readFile(out).catch(() => null);
      if (frame?.length) {
        images.push({ mime: "image/jpeg", data: frame.toString("base64") });
        shown.push(t);
      }
    }
    const fps = info.fps ? `${Math.round(info.fps * 100) / 100} fps` : "frame rate unknown";
    const text = `${name}: ${info.duration.toFixed(1)} s, ${info.width}×${info.height}, ${fps}, ${info.sound ? "with sound" : "no sound"}. ${images.length} frames at ${shown.map((t) => `${t.toFixed(1)} s`).join(", ")}.`;
    return { text, images };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
