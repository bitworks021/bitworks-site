import type { Grade } from "@/lib/config";

/**
 * How each class lab is served and how its browser storage is synced.
 *  - prefixes: localStorage keys that belong to this lab (cleared when a different
 *    student signs in on the same computer, then restored from their account)
 *  - localOnly: keys that are NEVER sent to the server (e.g. face prints = biometric data)
 */
export type LabConfig = {
  /** "browser": opens at /run/N; "download": a gated download that runs on the student's computer. */
  delivery: "browser" | "download";
  entry: string;
  prefixes: string[];
  localOnly: string[];
  isolated: boolean;          // needs COOP/COEP (Pyodide SharedArrayBuffer)
  csp: string;
  total: number;              // number of experiments, for progress bars
  progress: (data: Record<string, string>) => string[];
};

const parse = (s: string | undefined) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

const CDN_INLINE_CSP = (extraConnect = "") => [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net https://cdnjs.cloudflare.com",
  "worker-src 'self' blob:",
  `connect-src 'self' blob: data: https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://storage.googleapis.com ${extraConnect}`,
  "img-src 'self' data: blob:",
  "media-src 'self' blob: mediastream:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net",
  "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net",
  "object-src 'none'", "base-uri 'self'", "form-action 'none'", "frame-ancestors 'none'",
].join("; ");

// Classes 7 and 8 use the AI Vision Pro platform: same policy as the lab's own netlify.toml.
// The bridge is a same-origin script, so no inline scripts are needed.
const PRO_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net",
  "worker-src 'self' blob:",
  "connect-src 'self' blob: data: https://cdn.jsdelivr.net https://storage.googleapis.com",
  "img-src 'self' data: blob:", "media-src 'self' blob: mediastream:",
  "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net", "font-src 'self' data: https://cdn.jsdelivr.net",
  "object-src 'none'", "base-uri 'self'", "form-action 'none'", "frame-ancestors 'none'",
].join("; ");

/** Projects the student has opened in an AI Vision Pro lab (from its saved-files key). */
const proProgress = (filesKey: string) => (d: Record<string, string>) => {
  const files = parse(d[filesKey]) ?? {};
  return [...new Set(Object.values(files as Record<string, { project?: number }>)
    .map((f) => f?.project).filter((n): n is number => typeof n === "number"))].map(String);
};

export const LABS: Record<Grade, LabConfig> = {
  3: {
    delivery: "browser", entry: "index.html", prefixes: ["bw3."], localOnly: [], isolated: false, total: 33,
    csp: CDN_INLINE_CSP(),
    progress: (d) => {
      const s = parse(d["bw3.asi.v2"]) ?? {};
      return Object.keys(s.done ?? {}).filter((k) => /^m\d+$/.test(k) || k === "free").map((k) => k === "free" ? "33" : k.slice(1));
    },
  },
  4: {
    delivery: "browser", entry: "index.html", prefixes: ["aivs2_", "aivs3_"], localOnly: [], isolated: false, total: 50,
    csp: CDN_INLINE_CSP(),
    progress: (d) => {
      const p = parse(d["aivs2_prog"]) ?? {};
      return [...new Set([...Object.keys(p.tried ?? {}), ...Object.keys(p.b ?? {})])].slice(0, 200);
    },
  },
  5: {
    delivery: "browser", entry: "index.html", prefixes: ["aiv5_"], localOnly: ["aiv5_faces"], isolated: true, total: 56,
    csp: CDN_INLINE_CSP(),
    progress: (d) => ((parse(d["aiv5_done"]) ?? []) as number[]).map(String),
  },
  6: {
    delivery: "browser", entry: "index.html", prefixes: ["ags_"], localOnly: [], isolated: false, total: 56,
    csp: CDN_INLINE_CSP(),
    progress: (d) => ((parse(d["ags_tried"]) ?? []) as number[]).map((i) => String(Number(i) + 1)),
  },
  7: {
    delivery: "browser", entry: "index.html", prefixes: ["aiv_"], localOnly: ["aiv_faces_v1"], isolated: true, total: 108,
    csp: PRO_CSP, progress: proProgress("aiv_files_v1"),
  },
  8: {
    delivery: "browser", entry: "index.html", prefixes: ["aiv8_"], localOnly: ["aiv8_faces_v1"], isolated: true, total: 54,
    csp: PRO_CSP, progress: proProgress("aiv8_files_v1"),
  },
};

export const MAX_STATE_BYTES = 4_000_000;

/** Where a lab opens: the browser lab URL, or the gated download. */
export const labHref = (grade: number) => (LABS[grade as 4].delivery === "download" ? `/api/download/${grade}` : `/run/${grade}/index.html`);
