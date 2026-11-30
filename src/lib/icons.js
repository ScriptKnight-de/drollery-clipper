// The small line drawings the popup puts together itself, built element by element (no markup from strings).
const SVG = "http://www.w3.org/2000/svg";

// name -> the shapes of a 24 x 24 drawing, each as [element, attributes]
export const ICONS = {
  image: [["rect", { x: 3, y: 4, width: 18, height: 16, rx: 3 }], ["circle", { cx: 9, cy: 10, r: 2 }], ["path", { d: "m21 16-5-5-9 9" }]],
  video: [["rect", { x: 3, y: 5, width: 18, height: 14, rx: 3 }], ["path", { d: "m10 9 5 3-5 3z" }]],
  audio: [["path", { d: "M9 18V6l11-2v12" }], ["circle", { cx: 6, cy: 18, r: 3 }], ["circle", { cx: 17, cy: 16, r: 3 }]],
  tick: [["path", { d: "M20 6 9 17l-5-5" }]],
  cross: [["path", { d: "M6 6l12 12M18 6 6 18" }]],
};

/** A new <svg> element for the icon `name`. `doc` is only given by the tests. */
export function icon(name, doc = document) {
  const make = (tag, attributes) => {
    const element = doc.createElementNS(SVG, tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
    return element;
  };
  const svg = make("svg", { viewBox: "0 0 24 24" });
  for (const [tag, attributes] of ICONS[name]) svg.append(make(tag, attributes));
  return svg;
}
