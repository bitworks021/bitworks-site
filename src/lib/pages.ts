import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { parsePage } from "@/lib/page-builder/validate";
import type { PageData } from "@/lib/page-builder/types";

/**
 * Published pages made with the page builder. The tables are closed to browsers, so these
 * read with the service role and only ever select the published copy, never the draft.
 * Anything that goes wrong (not set up yet, database away) means "no designed page".
 */
const ready = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

export const getCourseDesign = cache(async (courseId: string): Promise<PageData | null> => {
  if (!ready() || !/^[0-9a-f-]{36}$/.test(courseId)) return null;
  const { data } = await createAdminClient().from("site_pages").select("published").eq("course_id", courseId).not("published", "is", null).maybeSingle();
  return data ? parsePage(data.published) : null;
});

export const getSitePage = cache(async (slug: string): Promise<{ id: string; data: PageData } | null> => {
  if (!ready() || !/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  const { data } = await createAdminClient().from("site_pages").select("id, published").eq("slug", slug).not("published", "is", null).maybeSingle();
  const page = data && parsePage(data.published);
  return page ? { id: data.id, data: page } : null;
});

export const getFooterPages = cache(async (): Promise<{ slug: string; title: string }[]> => {
  if (!ready()) return [];
  const { data } = await createAdminClient().from("site_pages").select("slug, title:published->root->props->>title").eq("in_footer", true).not("published", "is", null).limit(8);
  return ((data ?? []) as { slug: string; title: string | null }[]).filter((p): p is { slug: string; title: string } => Boolean(p.title)).sort((a, b) => a.title.localeCompare(b.title));
});

/** Addresses of every published stand-alone page, for the sitemap. */
export async function getPublishedPages(): Promise<string[]> {
  if (!ready()) return [];
  const { data } = await createAdminClient().from("site_pages").select("slug").is("course_id", null).not("published", "is", null).order("slug");
  return (data ?? []).map((p) => String(p.slug));
}

/** True when the database has no page-builder tables yet. */
export const notSetUp = (error: { code?: string } | null) => error?.code === "42P01" || error?.code === "PGRST205";
