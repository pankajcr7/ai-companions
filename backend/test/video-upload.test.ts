import { afterAll, expect, test } from "vitest";
import { detect } from "../src/attachments/detect.js";
import { client, makeApp, ORIGIN, signUp } from "./helpers.js";
import { multipart } from "./upload-helpers.js";

const app = await makeApp();
afterAll(() => app.close());

// The first bytes are what count: an ISO "ftyp" box (MP4, M4V, MOV) or WebM's EBML header.
const box = (brand: string, size: number) => Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from(`ftyp${brand}`), Buffer.alloc(size)]);
const MP4 = box("isom", 2000);
const MOV = box("qt  ", 2000);
const WEBM = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(2000)]);

test("videos are recognised from their bytes", () => {
  expect(detect("clip.mp4", MP4)).toEqual({ kind: "video", mime: "video/mp4" });
  expect(detect("clip.mov", MOV)).toEqual({ kind: "video", mime: "video/quicktime" });
  expect(detect("clip.webm", WEBM)).toEqual({ kind: "video", mime: "video/webm" });
  expect(detect("fake.mp4", Buffer.from("not a video at all, \u0000 just bytes"))).toBeNull();
});

async function owner() {
  const { cookie } = await signUp(app);
  const req = client(app, cookie);
  const id = (await req("POST", "/api/workspaces", { name: "Video Co", template: "head-only" })).json().id as string;
  const upload = (name: string, data: Buffer) => {
    const f = multipart({}, [["file", name, data]]);
    return app.inject({ method: "POST", url: `/api/workspaces/${id}/attachments`, payload: f.payload, headers: { ...f.headers, cookie, origin: ORIGIN } });
  };
  return { req, id, cookie, upload };
}

test("videos up to 25 MB can be attached; bigger ones and fakes are refused plainly", async () => {
  const o = await owner();
  const up = await o.upload("launch.mp4", MP4);
  expect(up.statusCode).toBe(200);
  expect(up.json()).toMatchObject({ name: "launch.mp4", kind: "video" });
  expect((await o.upload("big.mp4", Buffer.concat([MP4, Buffer.alloc(20 * 1024 * 1024)]))).statusCode).toBe(200);
  const tooBig = await o.upload("huge.mov", Buffer.concat([MOV, Buffer.alloc(26 * 1024 * 1024)]));
  expect(tooBig.statusCode).toBe(413);
  expect(tooBig.json().error.message).toBe("huge.mov is over 25 MB");
  expect((await o.upload("notes.txt", Buffer.alloc(11 * 1024 * 1024, 0x61))).json().error.message).toBe("notes.txt is over 10 MB");
  expect((await o.upload("fake.mp4", Buffer.from([0, 1, 2, 3, 0, 0, 9]))).statusCode).toBe(415);
});

test("a video saved into a project goes to public/, where the video code finds it", async () => {
  const o = await owner();
  const pid = (await o.req("POST", `/api/workspaces/${o.id}/projects`, { name: "Reel" })).json().id as string;
  const att = (await o.upload("launch.mp4", MP4)).json();
  expect((await o.req("POST", `/api/workspaces/${o.id}/attachments/${att.id}/save`, { projectId: pid })).json()).toEqual({ path: "public/launch.mp4" });
});

test("projects take videos up to 25 MB", async () => {
  const o = await owner();
  const pid = (await o.req("POST", `/api/workspaces/${o.id}/projects`, { name: "Footage" })).json().id as string;
  const body = multipart({}, [
    ["public/clip.mp4", "clip.mp4", Buffer.concat([MP4, Buffer.alloc(20 * 1024 * 1024)])],
    ["public/long.webm", "long.webm", Buffer.concat([WEBM, Buffer.alloc(26 * 1024 * 1024)])],
  ]);
  const res = await app.inject({ method: "POST", url: `/api/workspaces/${o.id}/projects/${pid}/upload`, payload: body.payload, headers: { ...body.headers, cookie: o.cookie, origin: ORIGIN } });
  expect(res.json()).toMatchObject({ added: 1, skipped: [{ path: "public/long.webm", reason: "larger than 25 MB" }] });
});
