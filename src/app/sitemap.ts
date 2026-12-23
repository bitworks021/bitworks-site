import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getCatalog } from "@/lib/catalog";
import { siteUrl } from "@/lib/config";
import { getPublishedPages } from "@/lib/pages";

/** The list of public pages for search engines. New courses and published pages are added by themselves. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [courses, pages] = await Promise.all([getCatalog(), getPublishedPages()]);
  return ["/", "/courses", ...courses.map((c) => `/courses/${c.slug}`), ...pages.map((slug) => `/pages/${slug}`), "/about", "/guntur", "/contact"]
    .map((path) => ({ url: siteUrl + path }));
}
