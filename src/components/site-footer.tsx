import Link from "next/link";
import { preview, site } from "@/lib/config";
import { Logo } from "@/components/logo";
import { getCatalog } from "@/lib/catalog";
import { getFooterPages } from "@/lib/pages";

export async function SiteFooter() {
  const [all, pages] = await Promise.all([getCatalog(), getFooterPages()]);
  const courses = all.slice(0, 6);
  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2.5 font-display text-lg font-bold"><Logo /> {site.name}</div>
          <p className="mt-3 max-w-sm text-white/80">
            AI and robotics for Classes 3 to 8. In the AI labs, camera pictures never leave the student&apos;s own computer.
          </p>
        </div>
        <div>
          <h2 className="mb-3 text-lg font-semibold">Courses</h2>
          <ul className="space-y-2 text-white/80">
            {courses.map((c) => <li key={c.id}><Link className="hover:text-sun" href={`/courses/${c.slug}`}>{c.title}</Link></li>)}
            <li><Link className="font-semibold text-sun hover:underline" href="/courses">All courses →</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-lg font-semibold">{preview ? "Help" : "Trust"}</h2>
          <ul className="space-y-2 text-white/80">
            {!preview && <>
            <li><Link className="hover:text-sun" href="/legal/privacy">Privacy policy</Link></li>
            <li><Link className="hover:text-sun" href="/legal/terms">Terms of use</Link></li>
            <li><Link className="hover:text-sun" href="/legal/refunds">Refunds &amp; cancellation</Link></li>
            </>}
            {pages.map((p) => <li key={p.slug}><Link className="hover:text-sun" href={`/pages/${p.slug}`}>{p.title}</Link></li>)}
            <li><Link className="hover:text-sun" href="/about">About us</Link></li>
            <li><Link className="hover:text-sun" href="/guntur">Classes in Guntur</Link></li>
            <li><Link className="hover:text-sun" href="/contact">Contact us</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/20 px-4 py-5 text-center text-sm text-white/80">
        © {new Date().getFullYear()} {preview ? site.short : `${site.legalEntity}. Payments are processed securely by Razorpay.`}
      </div>
    </footer>
  );
}
