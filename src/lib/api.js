// The part of Drollery's HTTP API the clipper uses. Docs: docs/api.md in the Drollery project.
import { explainError } from "./clip.js";
import { t } from "./i18n.js";

export class ApiError extends Error {
  constructor(message, status = 0) { super(message); this.status = status; }
}

export class Drollery {
  /** `allowed` is asked before every request, so that taking the agreement back also stops windows that are already open. */
  constructor(server, key, { allowed } = {}) { this.base = server.replace(/\/+$/, ""); this.key = key; this.allowed = allowed; }

  /** Throws when nothing may be sent any more. */
  async check() { if (this.allowed && !(await this.allowed())) throw new ApiError(t("errWithdrawn")); }

  async #call(path, { method = "GET", json, body, timeout = 30000 } = {}) {
    await this.check();
    const headers = { Authorization: `Bearer ${this.key}`, Accept: "application/json" };
    if (json !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeout);
    let res;
    try {
      res = await fetch(this.base + path, { method, headers, body, signal: ctl.signal, credentials: "omit", cache: "no-store" });
    } catch (e) {
      throw new ApiError(e?.name === "AbortError" ? t("errTimeout") : t("errUnreachable"));
    } finally { clearTimeout(timer); }
    if (!res.ok) {
      let detail = "";
      try { detail = String((await res.json()).detail ?? ""); } catch { /* not JSON */ }
      throw new ApiError(explainError(res.status, detail), res.status);
    }
    return res.status === 204 ? null : res.json();
  }

  get(id) { return this.#call(`/api/v1/items/${id}`); }
  me() { return this.#call("/api/v1/me"); }
  tags(q = "", limit = 8) { return this.#call(`/api/v1/tags?q=${encodeURIComponent(q)}&limit=${limit}`); }
  people(q = "", limit = 8) { return this.#call(`/api/v1/people?q=${encodeURIComponent(q)}&limit=${limit}`); }
  ingest(url, clip = {}) { return this.#call("/api/v1/ingest", { method: "POST", json: { url, ...clip } }); }
  patch(id, fields) { return this.#call(`/api/v1/items/${id}`, { method: "PATCH", json: fields }); }

  /** Upload one file. Returns { id, created }: created is false when the library already had this exact file. */
  upload(blob, filename) {
    const form = new FormData();
    form.append("file", blob, filename);
    return this.#call("/api/v1/items", { method: "POST", body: form, timeout: 10 * 60 * 1000 });
  }

  /** A person's picture needs the key too, so it is fetched here and shown from a local address. Null when there is none. */
  async picture(path) {
    if (!path) return null;
    try {
      await this.check();
      const res = await fetch(this.base + path, { headers: { Authorization: `Bearer ${this.key}` }, credentials: "omit" });
      return res.ok ? URL.createObjectURL(await res.blob()) : null;
    } catch { return null; }
  }

  itemUrl(id) { return `${this.base}/items/${id}`; }
  pictureUrl(path) { return path ? this.base + path : ""; }
}
