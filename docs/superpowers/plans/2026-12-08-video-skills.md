# Video Skills for the Team: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** People can upload videos, and the AI team automatically uses video and motion-design skills to make new videos or edit uploaded ones, previewed in the app and downloadable as MP4.

**Architecture:** Videos are a new upload kind. The team edits video as code: a Remotion project (React) that cuts, trims and layers the footage. A video guide (the team's video and motion-design skill, written in our own words from Remotion's agent skills, HyperFrames' production loop and motion-design practice) switches on automatically for any goal, task or chat about video, like the existing design, mobile and cinematic guides. The team "sees" a video through ffmpeg: its length, size, frame rate and a few frames as pictures. The in-browser preview already plays Remotion projects; it gains Range and CORS support for media and a Download MP4 button that renders in the browser with `@remotion/web-renderer`.

**Tech Stack:** Fastify + Prisma backend, `ffmpeg-static`, Remotion 4.0.549 (`remotion`, `@remotion/media`, `@remotion/player`, `@remotion/web-renderer`, `@remotion/transitions`) via esm.sh in the preview, Next.js frontend; vitest, Playwright.

**Spec:** owner's words (2026-12-08): "when uploading mp4 … showing unsupported file … give option of upload video so that user can edit video direct using our team … check skills like hyperframes, reanimate, motion designer, video edit skill … search on web, implement all skills so our team can edit video"; "add these skills to my agent company … auto execute when someone making or editing existing uploaded video". Owner skipped questions; the choices below are mine.

## Global Constraints

- Video kinds: MP4/M4V/MOV (ISO `ftyp` box) and WebM (EBML header), detected from the bytes, never the name alone.
- Videos up to 25 MB (`LIMITS.maxVideoBytes`) in attachments and project files; everything else keeps 10 MB. Files are stored in the database, whose free plan is small. Folder projects in the desktop app have no upload, so no limit applies to them.
- A video attached to a goal on a project is copied to `public/` (where Remotion's `staticFile()` looks), not `attachments/`.
- The team edits video only as code (a Remotion project). It never re-encodes on the server.
- Footage in the team's code uses `<Video>` from `@remotion/media` (it plays in the Player and renders in the browser), with `trimBefore` and `durationInFrames`, not `<OffthreadVideo>` and not `startFrom`/`endAt`.
- All `remotion` and `@remotion/*` packages use one exact version, `4.0.549`.
- The guide is our own text. No copying of other projects' skill files.
- The guide switches on from the goal, task or chat text (video, reel, clip, trim, cut, caption, subtitle, montage, motion graphics, animation video, mp4…) or from a video file in the project or attachments.

## Review Focus

- A video over 25 MB: refused with a plain message naming the limit, in the browser before upload and on the server.
- A corrupt file named `.mp4`: not detected as video ("isn't supported"). If ffmpeg can't read a stored video, read_file says so instead of throwing.
- ffmpeg missing or failing on the host: the team gets a short "couldn't look at this video" note, and the task continues.
- The preview of a project whose video isn't in `public/`: the guide tells the team where footage must live.
- Export of a composition the web renderer can't render: the button shows the renderer's error instead of freezing.

---

### Task 1: Videos are accepted

**Files:** `backend/src/attachments/detect.ts`, `backend/src/files/rules.ts` (+ `frontend/src/lib/file-rules.ts` parity), `backend/src/routes/attachments.ts`, `backend/src/files/service.ts` (addFiles, saveFile limits), `backend/src/attachments/service.ts` (copy videos to `public/`), `backend/src/attachments/extract.ts`, `backend/src/attachments/parts.ts`, `backend/src/files/preview.ts` (types), `frontend/src/lib/attachments.ts` (refusal). Tests: `backend/test/video-upload.test.ts`, `frontend/src/lib/attachments.test.ts`.

- [ ] Tests: an MP4 (ftyp), MOV and WebM upload as attachments with kind `video`; a 26 MB video gets 413 "over 25 MB"; a `.mp4` with junk bytes gets 415; a 20 MB video uploads into a project; a goal's video attachment is copied to `public/<name>`; the browser refusal says "over 25 MB" for a 26 MB `.mov`.
- [ ] Implement.

### Task 2: The team can see a video

**Files:** create `backend/src/files/video.ts` (`lookAtVideo(data: Buffer, name: string): Promise<{ text: string; images: { mime: string; data: string }[] }>`, using `ffmpeg-static`); modify `backend/src/harness/tools.ts` (read_file and read_attachment on a video). Test: `backend/test/video-look.test.ts` (makes a 2-second test video with ffmpeg).

- [ ] Tests: lookAtVideo reports duration ~2 s, 320×240, fps and 4–6 JPEG frames; junk bytes give a plain "couldn't read" message without throwing; read_file on a project video returns the same.
- [ ] Implement.

### Task 3: The video skill switches on by itself

**Files:** create `backend/src/goals/video.ts` (`VIDEO_GUIDE`, `isVideoWork(text: string, paths?: string[]): boolean`); modify `backend/src/goals/prompts.ts` (taskInstructions `video` flag), `backend/src/goals/quality.ts` (reviewPrompt `video`), `backend/src/goals/runner.ts`, the planner's instructions, the companion chat's instructions. Test: `backend/test/video-skill.test.ts`.

- [ ] Tests: isVideoWork is true for "trim my clip and add captions", "make a 30s product reel", a project with `public/intro.mp4`; false for "build a landing page" with no video files; taskInstructions with video includes the guide and without it doesn't; reviewPrompt includes it.
- [ ] Implement.

### Task 4: Preview plays footage and downloads MP4

**Files:** `backend/src/routes/preview.ts` (Range → 206, `access-control-allow-origin: *` and exposed range headers for media, CSP sandbox gains `allow-downloads`), `backend/src/files/app-builder.js` (Download MP4 in the Remotion player using `@remotion/web-renderer`; `remotion` pinned in esm.sh `deps` for Remotion packages), `frontend/src/components/app/files/PreviewDialog.tsx` + `ProjectPreview.tsx` (iframe sandbox `allow-downloads`). Tests: `backend/test/preview.test.ts` (Range), `backend/test/app-builder.test.ts` (button and pinned deps present), and a manual browser check rendering a short footage composition to a downloadable MP4.

- [ ] Tests, then implement.

### Task 5: Ship

- [ ] Backend, frontend and desktop checks; push (owner: "push now make it live" pattern); verify live.
