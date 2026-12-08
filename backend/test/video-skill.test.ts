import { expect, test } from "vitest";
import { planInstructions, taskInstructions } from "../src/goals/prompts.js";
import { reviewPrompt } from "../src/goals/quality.js";
import { isVideoWork, VIDEO_GUIDE, VIDEO_PLAN } from "../src/goals/video.js";

test("the video skill switches on for making or editing videos, and stays off for websites", () => {
  expect(isVideoWork("make a 30s product reel for Instagram")).toBe(true);
  expect(isVideoWork("trim my clip and add captions", { attachments: ["trip.mp4"] })).toBe(true);
  expect(isVideoWork("make the intro shorter and add our logo", { projectPaths: ["src/Root.tsx", "public/intro.mp4"] })).toBe(true);
  expect(isVideoWork("edit the uploaded footage into a teaser")).toBe(true);
  expect(isVideoWork("Make a YouTube intro for my channel")).toBe(true);
  expect(isVideoWork("an animated Instagram story ad for the sale")).toBe(true);
  // Websites that mention a video, or merely have one, are not video work.
  expect(isVideoWork("build a landing page for a bakery", { projectPaths: ["index.html"] })).toBe(false);
  expect(isVideoWork("a landing page for our gym with a background video")).toBe(false);
  expect(isVideoWork("Online store for swim shorts")).toBe(false);
  expect(isVideoWork("Website for our trailer rental business")).toBe(false);
  expect(isVideoWork("Change the hero title and add our logo", { projectPaths: ["index.html", "assets/hero.mp4"] })).toBe(false);
  expect(isVideoWork("update the pricing section", { projectPaths: ["index.html", "public/hero.mp4"] })).toBe(false);
  // But a website goal that asks for a video to be made is.
  expect(isVideoWork("make a promo video for our website launch")).toBe(true);
});

test("the guide is the team's own video and motion-design skill", () => {
  expect(VIDEO_GUIDE).toMatch(/^VIDEO GUIDE/);
  for (const must of ["Remotion", "@remotion/media", "4.0.549", "staticFile", "trimBefore", "read_file", "Download MP4", "1080×1920", "spring", "interpolate", "captions", "safe"]) expect(VIDEO_GUIDE).toContain(must);
  expect(VIDEO_GUIDE).not.toContain("OffthreadVideo />");
});

const agent = { name: "Ava", role: "Motion designer", workingStyle: "careful" };
const task = { title: "Cut the reel", instructions: "Trim public/trip.mp4 to 20 s", deliverable: "A Remotion project", criteria: ["20 s long"] };

test("it reaches the companion doing the work, Nova's plan and Nova's review", () => {
  expect(taskInstructions(agent, "Co", null, true, false, false, false, true)).toContain(VIDEO_GUIDE);
  expect(taskInstructions(agent, "Co", null, true, true, false, false, false)).not.toContain("VIDEO GUIDE");
  expect(planInstructions("Co", false, false, false, true)).toContain(VIDEO_PLAN);
  expect(planInstructions("Co", false, false, false, false)).not.toContain(VIDEO_PLAN);
  expect(reviewPrompt({ goal: "g", task, brief: null, guide: false, video: true, result: "done", files: [] })).toContain(VIDEO_GUIDE);
});
