import { FilterXSS } from "xss";

/** A link an admin typed: our own pages, anchors, web, email and phone links only. */
export function safeHref(href: unknown): string | null {
  const s = typeof href === "string" ? href.trim() : "";
  if (!s) return null;
  if (/^\/(?![/\\])/.test(s) || s.startsWith("#")) return s;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(s)) return s;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(s)) return `https://${s}`;   // "example.com/page"
  return null;
}

export function safeImage(src: unknown): string | null {
  const s = typeof src === "string" ? src.trim() : "";
  return /^https?:\/\//i.test(s) || /^\/(?![/\\])/.test(s) ? s : null;
}

const filter = new FilterXSS({
  whiteList: {
    p: ["style"], h2: ["style"], h3: ["style"], strong: [], b: [], em: [], i: [], u: [], s: [],
    ul: [], ol: ["start"], li: [], blockquote: [], br: [], hr: [], a: ["href", "target", "rel"],
  },
  stripIgnoreTag: true,
  stripIgnoreTagBody: ["script", "style"],
  css: { whiteList: { "text-align": true } },
});

/** Formatted text from the editor, reduced to the tags the editor itself can make. */
export const cleanHtml = (html: string) => filter.process(html);

/** The id of a YouTube video from any of its usual links, or null. */
export function youtubeId(url: unknown): string | null {
  const s = typeof url === "string" ? url.trim() : "";
  if (/^[\w-]{11}$/.test(s)) return s;
  return s.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/)?.[1] ?? null;
}
