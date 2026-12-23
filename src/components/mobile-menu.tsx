"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { preview } from "@/lib/config";

export function MobileMenu({ links, signedIn }: { links: { href: string; label: string }[]; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // eslint-disable-next-line react-hooks/set-state-in-effect -- close the menu after navigation
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="lg:hidden">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? "Close menu" : "Open menu"}
        className="grid size-10 place-items-center rounded-xl text-ink hover:bg-sunk">
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div id="mobile-nav" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            className="absolute inset-x-0 top-16 border-b border-line bg-elev p-4 shadow-soft">
            <ul className="flex flex-col gap-1">
              {links.map((l) => (
                <li key={l.href}><Link href={l.href} className="block rounded-xl px-4 py-3 font-medium hover:bg-sunk">{l.label}</Link></li>
              ))}
              {!signedIn && !preview && <li><Link href="/login" className="block rounded-xl px-4 py-3 font-medium hover:bg-sunk">Sign in</Link></li>}
              {signedIn && (
                <li>
                  <form action="/auth/signout" method="post">
                    <button className="w-full rounded-xl px-4 py-3 text-left font-medium text-bad hover:bg-sunk">Sign out</button>
                  </form>
                </li>
              )}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
