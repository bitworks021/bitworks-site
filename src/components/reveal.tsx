"use client";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Fades content up as it scrolls into view. The content is fully visible in the
 * server HTML; the effect only applies when JavaScript runs (html.js) and the
 * visitor has not asked for reduced motion (see globals.css).
 */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.classList.add("in"); io.disconnect(); }
    }, { rootMargin: "0px 0px -60px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} data-reveal="" className={className} style={{ transitionDelay: `${delay}s` }}>{children}</div>;
}
