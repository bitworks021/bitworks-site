import { z } from "zod";
import { BLOCK_NAMES, COLUMN_SLOTS } from "./config";
import type { PageData, PageItem } from "./types";

export const MAX_PAGE_BYTES = 400_000;
const Item = z.object({ type: z.enum(BLOCK_NAMES as [string, ...string[]]), props: z.looseObject({ id: z.string().min(1).max(100) }) });

function items(value: unknown, inColumn: boolean): PageItem[] {
  return z.array(Item).max(100).parse(value).map(({ type, props }) => {
    if (type !== "Columns") return { type, props };
    if (inColumn) throw new Error("Columns cannot be placed inside columns.");
    return { type, props: { ...props, ...Object.fromEntries(COLUMN_SLOTS.map((s) => [s, items(props[s] ?? [], true)])) } };
  });
}

const FILLER = ["Your heading", "Write here.", "First card", "Second card", "Third card", "New card", "First step", "New step", "First line", "New line", "First question", "New question"];
/** Text that new blocks start with and that nobody has replaced yet, or null. Publishing stops on it. */
export function leftoverFiller(page: PageData): string | null {
  const find = (v: unknown): string | null => {
    if (typeof v === "string") { const t = v.replace(/<[^>]*>/g, "").trim(); return FILLER.includes(t) ? t : null; }
    if (!v || typeof v !== "object") return null;
    // A list that follows the course details does not show its own lines, so those do not count.
    const hidden = "source" in v && v.source !== "own";
    for (const [k, x] of Object.entries(v)) { const hit = hidden && k === "items" ? null : find(x); if (hit) return hit; }
    return null;
  };
  return find(page.content);
}

/**
 * Checks a page that came from the browser or the database and keeps only what the builder uses.
 * Links, pictures and formatted text are made safe where they are drawn (see safe.ts).
 */
export function parsePage(value: unknown): PageData | null {
  try {
    if (JSON.stringify(value).length > MAX_PAGE_BYTES) return null;
    const v = z.object({ root: z.looseObject({ props: z.looseObject({ title: z.string().max(120).default(""), description: z.string().max(300).default("") }).optional() }), content: z.unknown() }).parse(value);
    return { root: { props: { title: v.root.props?.title ?? "", description: v.root.props?.description ?? "" } }, content: items(v.content, false) };
  } catch {
    return null;
  }
}
