// The team's video skill: making new videos and editing uploaded footage as Remotion projects, with motion-design
// craft. Written for this app from what Remotion's agent skills, HeyGen's HyperFrames production loop and common
// motion-design practice teach; it switches on by itself for video work, like the design and mobile guides.

const REMOTION = "4.0.549";

export const VIDEO_GUIDE = `VIDEO GUIDE (the deliverable is a video, or an edit of the owner's footage; if it's a web page that merely shows a video, ignore this guide):

How videos are made here
- A video is a Remotion project: React components drawn frame by frame. The app's Preview plays it and its Download MP4 button renders the file. Always write the code; never answer with editing advice only.
- Files: package.json with "remotion", "@remotion/media" and any other "@remotion/…" package all at exactly ${REMOTION}, "react" and "react-dom" at 19, and the script "dev": "remotion studio src/index.ts"; src/index.ts calls registerRoot(Root); src/Root.tsx has one <Composition id component durationInFrames fps width height defaultProps> per video; each scene in its own file under src/.
- Footage, music, logos and pictures live in public/ and load with staticFile("name.mp4"). The owner's uploaded videos are already in public/: find them with list_files. Never use links to other sites for media.
- Editing an existing video project: read Root and the scenes first and change only what was asked.

Working with footage
- Look at every clip with read_file before you cut it: you get its length, size, frame rate, sound, and frames spread across it. Choose moments from what you see and say which ones you used (for example "1.5–4 s: the product on the table").
- Play a clip with <Video src={staticFile("clip.mp4")} /> imported from "@remotion/media". Don't use <OffthreadVideo> or the old <Video> from "remotion": the MP4 download can't draw them. Skip the start with trimBefore (in frames) and set how long it plays with durationInFrames on its <Sequence>. Frames = Math.round(seconds × fps).
- Cuts: clips one after another in <Series> with <Series.Sequence durationInFrames>. Overlays (titles, captions, logo, lower thirds) go in <Sequence from durationInFrames> on top of the footage inside <AbsoluteFill>, back layers first.
- Framing: objectFit "cover" fills the frame (crops), "contain" shows all of it. For a vertical video from landscape footage, use cover and keep the subject centred with objectPosition.
- Speed with playbackRate (0.5 slow motion, 2 fast); sound with volume 0–1, or a function of the frame for fades; muted when only the music should play.
- The composition is as long as what's shown. Don't stretch past the footage you have unless you add title or end cards.

Formats
- Reels, Shorts, TikTok: 1080×1920, 15–60 s. YouTube and landscape: 1920×1080. Square posts: 1080×1080. 30 fps unless the footage is different. Use the length the owner asked for.

Motion design that looks professional
- Animate only from the frame: useCurrentFrame() with interpolate(frame, [from, to], [a, b], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }), or spring({ frame, fps, config: { damping: 200 } }) for moves that settle without bouncing. Never CSS transitions or keyframe animations: they don't render frame by frame.
- Timing: things enter in 10–20 frames, stay long enough to read (about 1 second for every 3 words), and leave faster than they came. Stagger related items by 3–6 frames. Ease out when something arrives, ease in-out when it moves.
- One focal point at a time. Size and contrast set the order of reading. Keep text inside safe margins (5% from each edge); in vertical videos keep key text out of the bottom 20% and top 12%, where apps put their buttons.
- Text: short (titles at most 6–10 words), large, high contrast: white with a soft shadow, or on a solid strip over busy footage. At most two fonts, loaded with @remotion/google-fonts (loadFont()) or from files in public/.
- Captions: 1–2 lines of at most about 32 characters each, shown in time with the speech. Use the owner's words or transcript; if you don't have the words, ask rather than invent them.
- Transitions: mostly straight cuts, on a beat or on movement. For a softer change use @remotion/transitions (<TransitionSeries> with fade() or slide()) of 10–20 frames.
- Pace: in social videos something changes every 2–4 s (a cut, a zoom, new text). A slow zoom (scale 1 → 1.08 across a shot) brings still pictures and static shots to life.
- Sound: music under speech at volume 0.1–0.2, faded in and out over about a second. Keep the clip's own sound unless asked otherwise.
- Brand: the brand kit's colours and fonts for titles, lower thirds and the end card. Marketing videos end on a clear call to action for 2–3 s.

So that Preview and Download MP4 work
- Styles the browser renderer can draw: no backdrop-filter, no CSS filters (Safari), order layers back to front instead of relying on z-index.
- Whole frames everywhere; every media file from public/.

When you finish
- Describe the video in a few lines, second by second (0–3 s: …), with its size and length, and tell the owner to play it in Preview and press Download MP4.`;

export const VIDEO_PLAN = `VIDEO GOALS: plan the video as a Remotion project made by the team (the video guide below is what the companion follows). Usually one task builds or edits the video, given to the companion best at design or motion; add one task for a script or caption text only when the owner gave none. Each task names the clips in public/ to use, the format (size and length), and the scenes in order. Acceptance criteria are checkable by reading the code: "Root has a 1080×1920 composition of 20 s", "public/trip.mp4 trimmed to 1.5–6 s", "the end card says …".`;

const VIDEO_WORDS = /\b(videos?|reels?|tiktok|youtube|footage|montage|motion graphics|vlog|b-roll|subtitles|instagram stor(?:y|ies)|story ad|mp4|mov|webm|remotion)\b/i;
// A website that merely shows a video isn't video work, unless the words ask for a video to be made.
const WEB_WORDS = /\b(website|web site|landing page|home ?page|web ?page|online store|web shop|site)\b/i;
const MAKE_VIDEO = /\b(make|create|produce|edit|cut|trim|render|film|turn)\b[^.!?\n]{0,40}\b(videos?|reels?|clips?|footage|youtube|tiktok)\b/i;
const EDIT_WORDS = /\b(edit|trim|cut|shorten|shorter|caption|subtitle|clip|intro|outro|music|sound|title|logo|speed|slow motion|zoom|transition)\b/i;
const VIDEO_FILE = /\.(mp4|m4v|mov|webm)$/i;
const REMOTION_PROJECT = /(^|\/)(remotion\.config\.[cm]?[jt]s|src\/Root\.[jt]sx?)$/;

/**
 * Video work: the words ask for a video; or they ask for an edit and a video is attached, or the project is already a
 * video (Remotion) project. A website that has a video file in it is not video work.
 */
export const isVideoWork = (text: string, o: { attachments?: string[]; projectPaths?: string[] } = {}) =>
  (VIDEO_WORDS.test(text) && (!WEB_WORDS.test(text) || MAKE_VIDEO.test(text))) ||
  (EDIT_WORDS.test(text) && ((o.attachments ?? []).some((n) => VIDEO_FILE.test(n)) || (o.projectPaths ?? []).some((p) => REMOTION_PROJECT.test(p))));
