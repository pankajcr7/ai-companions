import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import ffmpegPath from "ffmpeg-static";
import { videoType } from "../attachments/detect.js";

// How the team "watches" a video: its length, size, frame rate and sound, and a few frames as pictures.
const FRAMES = 6;
const ffmpeg = ffmpegPath as unknown as string | null;
/** Bigger footage is described but not decoded: too slow and memory-hungry for the small server. */
const MAX_PIXELS = 3840 * 2160;
const EXT: Record<string, string> = { "video/quicktime": ".mov", "video/webm": ".webm" };

// One ffmpeg at a time on the server, single-threaded, reading only the given local file.
let queue: Promise<unknown> = Promise.resolve();
function run(args: string[], signal?: AbortSignal): Promise<string> {
  const job = queue.then(
    () =>
      new Promise<string>((resolve) => {
        if (!ffmpeg || signal?.aborted) return resolve("");
        // ffmpeg reports a file's details on stderr, and exits with an error when only asked to describe it.
        execFile(ffmpeg, ["-hide_banner", "-threads", "1", ...args], { timeout: 30_000, maxBuffer: 4 * 1024 * 1024, signal }, (_err, _out, stderr) => resolve(String(stderr ?? "")));
      }),
  );
  queue = job.catch(() => {});
  return job;
}

type Info = { duration: number | null; width: number; height: number; fps: number | null; sound: boolean };

/** What ffmpeg reports about a file. Recordings from a browser often store no length ("N/A"). */
export function parseInfo(report: string): Info | null {
  const size = /Video:.*?\b(\d{2,5})x(\d{2,5})\b/.exec(report);
  if (!size) return null;
  const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(report);
  const duration = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : null;
  const fps = /(\d+(?:\.\d+)?) fps/.exec(report);
  // Phone videos are often stored sideways with a rotation to apply when shown.
  const turned = /rotation of -?(90|270)/.test(report) || /rotate\s*:\s*(90|270)/.test(report);
  const [w, h] = [Number(size[1]), Number(size[2])];
  return { duration: duration && duration > 0 ? duration : null, width: turned ? h : w, height: turned ? w : h, fps: fps ? Number(fps[1]) : null, sound: /Stream #\d+:\d+.*Audio:/.test(report) };
}

/** A video's details and up to six frames spread across it, for a companion to look at. Never throws. */
export async function lookAtVideo(data: Buffer, name: string, signal?: AbortSignal): Promise<{ text: string; images: { mime: string; data: string }[] }> {
  const unreadable = { text: `${name}: couldn't read this video (it may be damaged or in an unusual format).`, images: [] };
  if (signal?.aborted) return { text: `${name}: stopped.`, images: [] };
  const dir = await mkdtemp(path.join(os.tmpdir(), "video-look-"));
  try {
    // The file's real type, not its name, picks how ffmpeg opens it.
    const input = path.join(dir, `input${EXT[videoType(data) ?? ""] ?? ".mp4"}`);
    await writeFile(input, data);
    const info = parseInfo(await run(["-protocol_whitelist", "file", "-i", input], signal));
    if (!info) return unreadable;
    const fps = info.fps ? `${Math.round(info.fps * 100) / 100} fps` : "frame rate unknown";
    const about = `${name}: ${info.duration ? `${info.duration.toFixed(1)} s` : "length unknown"}, ${info.width}×${info.height}, ${fps}, ${info.sound ? "with sound" : "no sound"}.`;
    if (info.width * info.height > MAX_PIXELS) return { text: `${about} Frames aren't shown: footage this large is too slow to open here.`, images: [] };
    const times = info.duration ? Array.from({ length: FRAMES }, (_, i) => (info.duration! * (i + 0.5)) / FRAMES) : [0, 1, 2, 3, 5, 8];
    const images: { mime: string; data: string }[] = [];
    const shown: number[] = [];
    for (const [i, t] of times.entries()) {
      if (signal?.aborted) break;
      const out = path.join(dir, `frame${i}.jpg`);
      const grab = (fast: string[]) => run(["-loglevel", "error", "-protocol_whitelist", "file", ...fast, "-ss", t.toFixed(2), "-i", input, "-frames:v", "1", "-vf", "scale='min(640,iw)':-2", "-q:v", "5", "-y", out], signal);
      // Fast first: only the key frame at or just before the moment is decoded. Some encoders (a browser's, for one)
      // mark key frames in a way this misses; then that moment is decoded properly.
      await grab(["-skip_frame", "nokey", "-noaccurate_seek"]);
      let frame = await readFile(out).catch(() => null);
      if (!frame?.length && !signal?.aborted) {
        await grab([]);
        frame = await readFile(out).catch(() => null);
      }
      if (frame?.length) {
        images.push({ mime: "image/jpeg", data: frame.toString("base64") });
        shown.push(t);
      }
    }
    return { text: `${about} ${images.length} frames at ${shown.map((t) => `${t.toFixed(1)} s`).join(", ")}.`, images };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
