// Draws selected text as a picture (a "quote card") so that it can live in the library like any other item.
import { wrapLines, truncate, hostOf } from "./clip.js";

const W = 1080, PAD = 84, MAX_CHARS = 1200;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

// Plain grey, no accent colour. The card follows the browser's light or dark setting where the page can tell (the popup can; the
// background script of the one-click menu cannot, and draws the light one).
const PALETTE = {
  light: { bg: "#f4f4f5", text: "#1c1c1e", muted: "#5c5c61", faint: "#6b6b70", line: "rgba(0,0,0,.18)", quote: "rgba(0,0,0,.07)" },
  dark: { bg: "#1c1c1e", text: "#f2f2f3", muted: "#a8a8ad", faint: "#97979c", line: "rgba(255,255,255,.2)", quote: "rgba(255,255,255,.07)" },
};

/** A PNG Blob with the text, and where it came from underneath. `dark` overrides the browser's setting. */
export async function renderTextCard({ text, pageTitle = "", pageUrl = "", dark = globalThis.matchMedia?.("(prefers-color-scheme: dark)").matches }) {
  const c = PALETTE[dark ? "dark" : "light"];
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
  g.fillStyle = c.bg; g.fillRect(0, 0, W, H);
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  g.fillStyle = c.quote; g.font = `700 340px Georgia, serif`;                    // a big quotation mark in the empty corner under the text
  g.textAlign = "right"; g.fillText("\u201D", W - 40, H + 30); g.restore();

  g.fillStyle = c.text; g.font = `500 ${size}px ${FONT}`; g.textBaseline = "alphabetic";
  let y = PAD + size;
  for (const line of lines) { g.fillText(line, PAD + 24, y); y += lead; }

  if (source || title) {
    g.fillStyle = c.line; g.fillRect(PAD + 24, H - 104, W - PAD * 2 - 24, 2);
    g.fillStyle = c.muted; g.font = `500 30px ${FONT}`;
    g.fillText(title || source, PAD + 24, H - 58);
    if (title && source) { g.font = `400 26px ${FONT}`; g.fillStyle = c.faint; g.fillText(source, PAD + 24, H - 24); }
  }
  return canvas.convertToBlob({ type: "image/png" });
}
