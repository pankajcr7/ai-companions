import { execFile } from "node:child_process";
import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import ffmpegPath from "ffmpeg-static";
import { afterAll, expect, test } from "vitest";
import { prisma } from "../src/db.js";
import { addFiles } from "../src/files/service.js";
import { lookAtVideo, parseInfo } from "../src/files/video.js";
import { attachmentTools, projectTools } from "../src/harness/tools.js";
import { client, makeApp, signUp } from "./helpers.js";

/** A real 2-second 320×240 test video at 25 fps, with a tone, made by ffmpeg itself. */
async function testVideo() {
  const dir = await mkdtemp(path.join(os.tmpdir(), "video-test-"));
  const out = path.join(dir, "clip.mp4");
  await promisify(execFile)(ffmpegPath as unknown as string, ["-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=duration=2:size=320x240:rate=25", "-f", "lavfi", "-i", "sine=frequency=440:duration=2", "-c:v", "mpeg4", "-c:a", "aac", "-shortest", out]);
  return readFile(out);
}

test("the team sees a video's length, size, frame rate, sound and frames spread across it", async () => {
  const look = await lookAtVideo(await testVideo(), "public/clip.mp4");
  expect(look.text).toContain("public/clip.mp4: 2.0 s, 320×240, 25 fps, with sound");
  expect(look.images.length).toBeGreaterThanOrEqual(4);
  expect(look.images.length).toBeLessThanOrEqual(6);
  for (const i of look.images) {
    expect(i.mime).toBe("image/jpeg");
    expect(i.data.startsWith("/9j/")).toBe(true);
  }
  expect(look.text).toMatch(/frames at 0\.\d s, .* 1\.\d s/);
});

test("a recording without a stored length, and footage too big to decode here, are still described", () => {
  const webcam = "Input #0, matroska,webm, from 'in.webm':\n  Duration: N/A, start: 0.000000, bitrate: N/A\n  Stream #0:0: Video: vp8, yuv420p, 1280x720, SAR 1:1 DAR 16:9, 30 fps\n  Stream #0:1: Audio: opus, 48000 Hz";
  expect(parseInfo(webcam)).toEqual({ duration: null, width: 1280, height: 720, fps: 30, sound: true });
  const phone = "  Duration: 00:00:05.00, start: 0.000000\n  Stream #0:0: Video: hevc, yuv420p, 3840x2160, 30 fps\n    displaymatrix: rotation of -90.00 degrees";
  expect(parseInfo(phone)).toMatchObject({ duration: 5, width: 2160, height: 3840 });
});

test("videos the browser made (Download MP4) can be looked at too", async () => {
  const look = await lookAtVideo(await readFile(new URL("./fixtures/browser-export.mp4", import.meta.url)), "Reel.mp4");
  expect(look.text).toContain("Reel.mp4: 2.0 s, 640×360, 30 fps, with sound");
  expect(look.images.length).toBe(6);
});

test("looking stops when the task does", async () => {
  const ctl = new AbortController();
  ctl.abort();
  expect((await lookAtVideo(await testVideo(), "clip.mp4", ctl.signal)).images).toEqual([]);
});

test("a damaged video is described plainly instead of failing", async () => {
  const look = await lookAtVideo(Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypisom"), Buffer.alloc(500)]), "broken.mp4");
  expect(look).toEqual({ text: "broken.mp4: couldn't read this video (it may be damaged or in an unusual format).", images: [] });
});

const app = await makeApp();
afterAll(() => app.close());

test("the team's file tools show videos as frames: a project file and an attachment", async () => {
  const { cookie } = await signUp(app);
  const req = client(app, cookie);
  const id = (await req("POST", "/api/workspaces", { name: "Film Co", template: "head-only" })).json().id as string;
  const pid = (await req("POST", `/api/workspaces/${id}/projects`, { name: "Film" })).json().id as string;
  const project = await prisma.project.findUniqueOrThrow({ where: { id: pid } });
  const video = await testVideo();
  await addFiles(pid, project.createdById, [{ path: "public/clip.mp4", data: video }], []);
  const signal = new AbortController().signal;
  const read = projectTools(project, { write: null, read: new Map() }).find((t) => t.name === "read_file")!;
  const seen = (await read.run({ path: "public/clip.mp4" } as never, signal)) as { text: string; images: unknown[] };
  expect(seen.text).toContain("public/clip.mp4: 2.0 s, 320×240");
  expect(seen.images.length).toBeGreaterThan(3);

  const att = await prisma.attachment.create({ data: { workspaceId: id, userId: project.createdById, name: "trip.mp4", mime: "video/mp4", kind: "video", size: video.length, blobHash: (await prisma.projectEntry.findFirstOrThrow({ where: { projectId: pid, path: "public/clip.mp4" } })).blobHash! } });
  const readAtt = attachmentTools([att]).find((t) => t.name === "read_attachment")!;
  const seenAtt = (await readAtt.run({ name: "trip.mp4" } as never, signal)) as { text: string; images: unknown[] };
  expect(seenAtt.text).toContain("trip.mp4: 2.0 s");
  expect(seenAtt.images.length).toBeGreaterThan(3);
});
