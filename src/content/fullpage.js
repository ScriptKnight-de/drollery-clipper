// The steps of a full-page screenshot that happen inside the page. Each function is handed to scripting.executeScript by itself, so
// each must be self-contained: only the page's own globals, no imports and nothing else from this file. What has to be remembered
// between two steps is kept on the extension's own side of the page (globalThis.__drolleryFull, which the page cannot see).

/** Get ready: no smooth scrolling, no snapping, no scrollbar in the picture. Returns the page's measures in CSS pixels. */
export function preparePage() {
  const changed = [];
  // set through the element's style, which a page's content security policy does not block, and noted so it can be put back
  const set = (el, name, value) => {
    if (!changed.some((c) => c.el === el && c.name === name)) changed.push({ el, name, value: el.style.getPropertyValue(name), priority: el.style.getPropertyPriority(name) });
    el.style.setProperty(name, value, "important");
  };
  const state = { changed, x: scrollX, y: scrollY, fixed: new Map(), stopped: false };
  // Esc stops the capture; the page does not get this key press, so that it does not also close something there
  state.onKey = (e) => {
    if (e.key !== "Escape") return;
    state.stopped = true;
    e.preventDefault(); e.stopImmediatePropagation();
  };
  addEventListener("keydown", state.onKey, true);
  globalThis.__drolleryFull = state;
  for (const el of [document.documentElement, document.body].filter(Boolean)) {
    set(el, "scroll-behavior", "auto"); set(el, "scroll-snap-type", "none"); set(el, "scrollbar-width", "none");
  }
  return { height: document.scrollingElement.scrollHeight, view: document.documentElement.clientHeight, width: innerWidth, dpr: devicePixelRatio || 1 };
}

export function scrollPage(y) {
  scrollTo({ top: y, left: globalThis.__drolleryFull?.x ?? 0, behavior: "instant" });
}

/** True once Esc was pressed. */
export function wasStopped() {
  return Boolean(globalThis.__drolleryFull?.stopped);
}

/**
 * Right before a picture. Bars that stay on the screen while scrolling would be in every part, so they are shown once: those in the
 * upper half in the first picture, those in the lower half in the last. "Sticky" elements are put where they belong in the page.
 * Returns where the page really is, or null when it is not the page that was prepared.
 */
export function settlePage(first, last) {
  const state = globalThis.__drolleryFull;
  if (!state) return null;
  const set = (el, name, value) => {
    if (!state.changed.some((c) => c.el === el && c.name === name)) state.changed.push({ el, name, value: el.style.getPropertyValue(name), priority: el.style.getPropertyPriority(name) });
    el.style.setProperty(name, value, "important");
  };
  const reset = (el, name) => {
    const c = state.changed.find((x) => x.el === el && x.name === name);
    if (c) el.style.setProperty(name, c.value, c.priority);
  };
  for (const el of document.querySelectorAll("body *")) {                  // looked at every time: pages add bars while they scroll
    const position = state.fixed.has(el) ? "fixed" : getComputedStyle(el).position;
    if (position === "sticky") {
      set(el, "position", "relative");
      for (const side of ["top", "right", "bottom", "left"]) set(el, side, "auto");
    } else if (position === "fixed") {
      if (!state.fixed.has(el)) state.fixed.set(el, el.getBoundingClientRect().top >= innerHeight / 2 ? "bottom" : "top");
      if (state.fixed.get(el) === "top" ? first : last) { reset(el, "opacity"); reset(el, "transition"); }
      else { set(el, "transition", "none"); set(el, "opacity", "0"); }      // opacity, because a child can undo "visibility: hidden"
    }
  }
  return { y: scrollY };
}

/** Put everything back, the place on the page too. */
export function restorePage() {
  const state = globalThis.__drolleryFull;
  if (!state) return;
  removeEventListener("keydown", state.onKey, true);
  scrollTo({ top: state.y, left: state.x, behavior: "instant" });          // first: smooth scrolling is still switched off here
  for (const { el, name, value, priority } of state.changed.reverse()) el.style.setProperty(name, value, priority);
  delete globalThis.__drolleryFull;
}
