"use client";
import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";

export type PathStop = {
  n: number; title: string; text: string; question: string; tool: string; code: string;
  /** Where the button goes, and what it says. */
  href: string; action: string;
};

/** The class path: one stop per class on the line; picking a stop shows what that class learns. */
export function ClassPath({ stops, start }: { stops: PathStop[]; start: number }) {
  const [n, setN] = useState(start);
  const cur = stops.find((s) => s.n === n) ?? stops[0];
  return (
    <>
      <div className="mt-9 overflow-x-auto px-1 pb-3 pt-1.5">
        <div role="group" aria-label="Choose a class" className="relative grid min-w-[620px]" style={{ gridTemplateColumns: `repeat(${stops.length}, minmax(0, 1fr))` }}>
          <div aria-hidden className="absolute inset-x-0 top-[34px] h-4 rounded-lg bg-ink" />
          {stops.map((s) => (
            <button key={s.n} type="button" aria-pressed={s.n === cur.n} onClick={() => setN(s.n)}
              className="group relative flex cursor-pointer flex-col items-center gap-1.5 text-lg font-bold">
              <span className={clsx("grid size-[84px] place-items-center rounded-full border-8 border-ink font-display text-[34px] font-extrabold leading-none transition",
                s.n === cur.n ? "bg-brand text-white" : "bg-white group-hover:bg-sun")}>{s.n}</span>
              Class {s.n}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" className="mt-5 flex flex-wrap gap-8 rounded-[28px] bg-sun p-6 sm:p-11">
        <div className="min-w-0 flex-[1_1_400px]">
          <h3 className="text-4xl font-extrabold leading-tight">{cur.title}</h3>
          <p className="mt-2 text-xl">{cur.text}</p>
          <p className="mt-4"><strong>The question they answer:</strong> {cur.question}</p>
        </div>
        <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-3.5">
          <p><strong>Tool</strong><br />{cur.tool}</p>
          <p><strong>How they code</strong><br />{cur.code}</p>
          <Link href={cur.href} className="mt-1.5 self-start rounded-full bg-ink px-6 py-3 font-bold text-white transition hover:bg-brand">{cur.action}</Link>
        </div>
      </div>
    </>
  );
}
