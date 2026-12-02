import Link from "next/link";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-4 text-center">
      <div>
        <div className="mx-auto w-fit animate-float"><Logo size={64} /></div>
        <p className="mt-6 font-mono text-sm text-ink-3">404</p>
        <h1 className="mt-2 text-4xl font-bold">Our AI looked everywhere…</h1>
        <p className="mt-3 text-ink-2">…but couldn&apos;t find this page. Even good models make mistakes!</p>
        <Link href="/" className={buttonClass("primary", "md", "mt-8")}>Back to home</Link>
      </div>
    </main>
  );
}
