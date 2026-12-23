import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/config";

export const metadata: Metadata = { title: "Registration opens soon", robots: { index: false } };

/** Where register, sign-in and checkout links lead while the site runs as a preview (see `preview` in lib/config.ts). */
export default function OpeningSoonPage() {
  return (
    <div className="bg-sun">
      <div className="mx-auto max-w-3xl px-4 py-24 text-lg sm:px-6">
        <h1 className="text-balance text-[42px] font-extrabold leading-none sm:text-6xl">Registration opens soon</h1>
        <p className="mt-5 max-w-xl text-xl">You can look through every course today. To hear when registration opens, or to ask about a class, write to us.</p>
        <div className="mt-8 flex flex-wrap gap-3 font-bold">
          <a href={`mailto:${site.supportEmail}`} className="rounded-full bg-ink px-7 py-3.5 text-white transition hover:bg-brand">{site.supportEmail}</a>
          <Link href="/courses" className="rounded-full border-2 border-ink px-7 py-3 transition hover:bg-ink hover:text-white">See the courses</Link>
        </div>
      </div>
    </div>
  );
}
