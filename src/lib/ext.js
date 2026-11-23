// One name for the extension API in both browsers. Firefox has `browser` (promises); Chrome's `chrome` returns promises too in Manifest V3.
export const ext = globalThis.browser ?? globalThis.chrome;
