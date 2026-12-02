import Link from "next/link";
import { site } from "@/lib/config";
import { Logo } from "@/components/logo";
import { getCatalog } from "@/lib/catalog";

export async function SiteFooter() {
  const courses = (await getCatalog()).slice(0, 6);
  return (
    <footer className="mt-24 border-t border-line bg-elev">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2.5 font-display text-lg font-bold"><Logo /> {site.name}</div>
          <p className="mt-3 max-w-sm text-sm text-ink-2">
            Hands-on AI and Python for Classes 4–8. All AI runs on the student&apos;s own computer, and camera pictures never leave it.
          </p>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold">Courses</h2>
          <ul className="space-y-2 text-sm text-ink-2">
            {courses.map((c) => <li key={c.id}><Link className="hover:text-brand" href={`/courses/${c.slug}`}>{c.title}</Link></li>)}
            <li><Link className="font-semibold text-brand hover:underline" href="/courses">All courses →</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold">Trust</h2>
          <ul className="space-y-2 text-sm text-ink-2">
            <li><Link className="hover:text-brand" href="/legal/privacy">Privacy policy</Link></li>
            <li><Link className="hover:text-brand" href="/legal/terms">Terms of use</Link></li>
            <li><Link className="hover:text-brand" href="/legal/refunds">Refunds &amp; cancellation</Link></li>
            <li><Link className="hover:text-brand" href="/contact">Contact us</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-ink-3">
        © {new Date().getFullYear()} {site.legalEntity}. Payments are processed securely by Razorpay.
      </div>
    </footer>
  );
}
