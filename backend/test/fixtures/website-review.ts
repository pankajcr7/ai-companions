import sharp from "sharp";
import type { WebsiteCapture } from "../../src/goals/website-review.js";

// Authored control: only the width of the order link changes. No scripts or external assets.
export const bakeryDraft = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Crumb Bakery</title>
<style>
  * { box-sizing: border-box }
  body { margin: 0; padding: 40px 28px; color: #33221b; background: #fff8e8; font: 18px/1.5 system-ui }
  h1 { font: bold clamp(42px,7vw,86px)/1.06 Georgia,serif; max-width: 12ch; margin: 32px 0 18px }
  a { display: flex; justify-content: space-between; width: 470px; padding: 16px;
      background: #154835; color: white; text-decoration: none }
  section { margin-top: 44px; border-top: 1px solid #ac978a; max-width: 540px }
</style></head>
<body><header>CRUMB BAKERY</header>
<main><h1>Our morning bake</h1><p>Reserve a loaf for pickup before noon.</p>
<a href="#menu">Choose a loaf <span>See menu ↓</span></a>
<section id="menu"><h2>Today’s loaves</h2><p>Seeded rye · ₹180</p><p>Country sourdough · ₹220</p></section>
</main></body></html>`;
export const bakeryRepair = bakeryDraft.replace("width: 470px", "width: min(310px, 100%)");

// Distinct, valid PNGs for transport tests. The opt-in browser test never substitutes these.
export async function mockPair(revised = false): Promise<WebsiteCapture> {
  const png = async (width: number, height: number, background: string) =>
    (await sharp({ create: { width, height, channels: 3, background } }).png().toBuffer()).toString("base64");
  return {
    status: "captured",
    shots: [
      { width: 390, height: 844, mime: "image/png", data: await png(390, 844, revised ? "#f1ead7" : "#ddbb82"), overflowPx: 0 },
      { width: 1440, height: 900, mime: "image/png", data: await png(1440, 900, revised ? "#fbf9f0" : "#bf773e"), overflowPx: 0 },
    ],
  };
}
