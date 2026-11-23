// Draws selected text as a picture (a "quote card") so that it can live in the library like any other item.
import { wrapLines, truncate, hostOf } from "./clip.js";

const W = 1080, PAD = 84, MAX_CHARS = 1200;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** A PNG Blob with the text, and where it came from underneath. */
export async function renderTextCard({ text, pageTitle = "", pageUrl = "" }) {
  const body = truncate(String(text).trim(), MAX_CHARS);
  const size = body.length > 600 ? 38 : body.length > 280 ? 46 : body.length > 90 ? 56 : 68;
  const lead = Math.round(size * 1.38);
  const probe = new OffscreenCanvas(10, 10).getContext("2d");
  probe.font = `500 ${size}px ${FONT}`;
  const lines = wrapLines((s) => probe.measureText(s).width, body, W - PAD * 2 - 24);
  const source = hostOf(pageUrl);
  const title = truncate(pageTitle, 70);
  const footer = source || title ? 120 : 24;
  const H = Math.max(420, PAD + 60 + lines.length * lead + footer + PAD / 2);

  const canvas = new OffscreenCanvas(W, H);
  const g = canvas.getContext("2d");
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#fbf3dd"); bg.addColorStop(1, "#f1e6c6");
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = "#ffb800"; g.fillRect(0, 0, 18, H);                            // the accent bar
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  g.fillStyle = "rgba(255,184,0,.2)"; g.font = `700 340px Georgia, serif`;      // a big quotation mark in the empty corner under the text
  g.textAlign = "right"; g.fillText("\u201D", W - 40, H + 30); g.restore();

  g.fillStyle = "#26222e"; g.font = `500 ${size}px ${FONT}`; g.textBaseline = "alphabetic";
  let y = PAD + size;
  for (const line of lines) { g.fillText(line, PAD + 24, y); y += lead; }

  if (source || title) {
    g.fillStyle = "rgba(38,34,46,.18)"; g.fillRect(PAD + 24, H - 104, W - PAD * 2 - 24, 2);
    g.fillStyle = "#5e586c"; g.font = `500 30px ${FONT}`;
    g.fillText(title || source, PAD + 24, H - 58);
    if (title && source) { g.font = `400 26px ${FONT}`; g.fillStyle = "#675f76"; g.fillText(source, PAD + 24, H - 24); }
  }
  return canvas.convertToBlob({ type: "image/png" });
}
