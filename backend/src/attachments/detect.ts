import { unzipSync } from "fflate";

export type Kind = "image" | "pdf" | "office" | "text" | "video";
const OFFICE: Record<string, string> = {
  "word/document.xml": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "xl/workbook.xml": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "ppt/presentation.xml": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
const starts = (d: Buffer, hex: string) => d.subarray(0, hex.length / 2).equals(Buffer.from(hex, "hex"));
// ISO media "ftyp" brands that are video (not HEIC/AVIF pictures or M4A audio, which share the box).
const VIDEO_BRANDS = new Set(["isom", "iso2", "iso3", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "M4VH", "M4VP", "qt  ", "3gp4", "3gp5", "3gp6", "3g2a", "dash", "mmp4", "MSNV", "XAVC"]);

/** A video file from its first bytes: MP4, M4V or MOV (an "ftyp" box), or WebM. */
export function videoType(d: Buffer): string | null {
  if (d.subarray(4, 8).toString("latin1") === "ftyp") {
    const brand = d.subarray(8, 12).toString("latin1");
    return VIDEO_BRANDS.has(brand) ? (brand === "qt  " ? "video/quicktime" : "video/mp4") : null;
  }
  return starts(d, "1a45dfa3") ? "video/webm" : null;
}

/** The file's real type from its first bytes; the name never decides. SVG and any other UTF-8 text is "text". */
export function detect(_name: string, d: Buffer): { kind: Kind; mime: string } | null {
  if (starts(d, "89504e470d0a1a0a")) return { kind: "image", mime: "image/png" };
  if (starts(d, "ffd8ff")) return { kind: "image", mime: "image/jpeg" };
  if (d.subarray(0, 4).toString("latin1") === "GIF8") return { kind: "image", mime: "image/gif" };
  if (d.subarray(0, 4).toString("latin1") === "RIFF" && d.subarray(8, 12).toString("latin1") === "WEBP") return { kind: "image", mime: "image/webp" };
  if (d.subarray(0, 5).toString("latin1") === "%PDF-") return { kind: "pdf", mime: "application/pdf" };
  const video = videoType(d);
  if (video) return { kind: "video", mime: video };
  if (starts(d, "504b0304")) {
    try {
      // Only the entry names are read; nothing is inflated, so a zip bomb costs nothing here.
      let found: string | undefined;
      unzipSync(d, {
        filter: (f) => {
          if (!found && f.name in OFFICE) found = f.name;
          return false;
        },
      });
      return found ? { kind: "office", mime: OFFICE[found] } : null;
    } catch {
      return null;
    }
  }
  const head = d.subarray(0, 8192);
  if (head.includes(0)) return null;
  try {
    // stream: true lets the sample end in the middle of a character (any non-English text).
    new TextDecoder("utf-8", { fatal: true }).decode(head, { stream: true });
    return { kind: "text", mime: "text/plain" };
  } catch {
    return null;
  }
}
