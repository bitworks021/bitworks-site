import type { MetadataRoute } from "next";
import { indexable, siteUrl } from "@/lib/config";

/** Tells search engines what they may read: the public pages, not accounts, payments or admin. */
export default function robots(): MetadataRoute.Robots {
  if (!indexable) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*", allow: "/",
      disallow: ["/admin", "/api/", "/auth/", "/account", "/dashboard", "/teacher", "/learn/", "/run/", "/preview/", "/receipts/", "/checkout/", "/courses/*/checkout", "/reset-password"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
