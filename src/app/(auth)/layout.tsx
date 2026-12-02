import Link from "next/link";
import { Logo } from "@/components/logo";
import { site } from "@/lib/config";
import { ShieldCheck, Sparkles, Camera } from "lucide-react";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(0,560px)]">
      <aside className="relative hidden overflow-hidden bg-[#110f2a] p-12 text-white lg:flex lg:flex-col">
        <div className="mesh absolute inset-0 opacity-90" aria-hidden />
        <div className="dotgrid absolute inset-0 opacity-30" aria-hidden />
        <Link href="/" className="relative flex items-center gap-2.5 font-display text-xl font-bold"><Logo size={36} /> {site.name}</Link>
        <div className="relative mt-auto max-w-md">
          <h2 className="font-display text-4xl font-bold leading-tight">Your child builds real AI, <span className="grad-text">and learns to question it.</span></h2>
          <ul className="mt-8 space-y-4 text-white/85">
            <li className="flex gap-3"><Sparkles className="mt-0.5 size-5 shrink-0 text-amber-300" /> 50–108 hands-on experiments per class, from blocks to building neural networks.</li>
            <li className="flex gap-3"><Camera className="mt-0.5 size-5 shrink-0 text-cyan-300" /> All AI runs on your own computer: camera pictures never leave it.</li>
            <li className="flex gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-300" /> Parent-verified accounts. Take one class or several, each unlocked separately.</li>
          </ul>
        </div>
      </aside>
      <main id="main" className="flex flex-col px-5 py-8 sm:px-10">
        <Link href="/" className="mb-8 flex items-center gap-2 font-display font-bold lg:hidden"><Logo /> {site.name}</Link>
        <div className="my-auto w-full">{children}</div>
      </main>
    </div>
  );
}
