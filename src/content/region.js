// Lets the person drag a rectangle over the page. Injected only when "Select an area" is chosen. Reports the rectangle to the background
// script, which takes the picture after this overlay is gone. Esc or a click without dragging cancels.
(() => {
  if (window.__drolleryRegion) return;
  window.__drolleryRegion = true;
  const host = document.createElement("div");
  host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;cursor:crosshair";
  const root = host.attachShadow({ mode: "closed" });
  // plain colours, no accent: white outline on a dark veil; the hint follows the page's light or dark setting
  const say = (key, fallback) => (globalThis.chrome ?? globalThis.browser)?.i18n?.getMessage?.(key) || fallback;
  root.innerHTML = `<style>
    .veil{position:fixed;inset:0;background:rgba(0,0,0,.4);font:500 14px/1.4 system-ui,sans-serif}
    .box{position:fixed;border:2px solid #fff;outline:1px solid rgba(0,0,0,.6);border-radius:4px;box-shadow:0 0 0 99999px rgba(0,0,0,.5);display:none}
    .hint,.size{background:#1c1c1e;color:#f2f2f3;border:1px solid rgba(255,255,255,.28);box-shadow:0 6px 20px rgba(0,0,0,.35)}
    .hint{position:fixed;left:50%;top:18px;transform:translateX(-50%);padding:8px 14px;border-radius:12px;font:500 14px/1.4 system-ui,sans-serif}
    .hint b{font-weight:700}
    .size{position:fixed;border-radius:6px;padding:2px 8px;font:600 12px/18px system-ui,sans-serif;font-variant-numeric:tabular-nums;display:none;box-shadow:none}
    @media (prefers-color-scheme: light){.hint,.size{background:#fff;color:#1c1c1e;border-color:rgba(0,0,0,.28)}}
  </style><div class="veil"></div><div class="box"></div><div class="size"></div><div class="hint"></div>`;
  const hint = root.querySelector(".hint"), esc = document.createElement("b");
  esc.textContent = say("regionKey", "Esc");
  hint.append(say("regionDrag", "Drag over what to clip"), " \u00a0·\u00a0 ", esc, " " + say("regionCancel", "to cancel"));
  const box = root.querySelector(".box"), size = root.querySelector(".size"), veil = root.querySelector(".veil");
  let start = null, rect = null;
  const done = (result) => {
    host.remove(); removeEventListener("keydown", key, true); window.__drolleryRegion = false;
    if (result) setTimeout(() => chrome.runtime.sendMessage({ type: "region", ...result }), 120);     // a moment for the page to repaint without the overlay
    else chrome.runtime.sendMessage({ type: "region", cancelled: true });
  };
  const key = (e) => { if (e.key === "Escape") { e.preventDefault(); done(null); } };
  const draw = () => {
    Object.assign(box.style, { display: "block", left: rect.x + "px", top: rect.y + "px", width: rect.w + "px", height: rect.h + "px" });
    size.textContent = `${Math.round(rect.w)} × ${Math.round(rect.h)}`;
    Object.assign(size.style, { display: "block", left: rect.x + "px", top: Math.max(4, rect.y - 26) + "px" });
    veil.style.background = "transparent";
  };
  host.addEventListener("pointerdown", (e) => { start = { x: e.clientX, y: e.clientY }; rect = { x: e.clientX, y: e.clientY, w: 0, h: 0 }; host.setPointerCapture(e.pointerId); e.preventDefault(); });
  host.addEventListener("pointermove", (e) => {
    if (!start) return;
    rect = { x: Math.min(start.x, e.clientX), y: Math.min(start.y, e.clientY), w: Math.abs(e.clientX - start.x), h: Math.abs(e.clientY - start.y) };
    draw();
  });
  host.addEventListener("pointerup", () => {
    if (!start) return;
    const r = rect; start = null;
    if (!r || r.w < 12 || r.h < 12) return done(null);
    host.style.display = "none";
    done({ rect: r, dpr: window.devicePixelRatio || 1 });
  });
  addEventListener("keydown", key, true);
  document.documentElement.appendChild(host);
})();
