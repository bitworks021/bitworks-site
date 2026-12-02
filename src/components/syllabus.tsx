import clsx from "clsx";
import { Check } from "lucide-react";
import { STRANDS } from "@/lib/config";
import type { Curriculum } from "@/lib/courses";

export function StrandChips({ strands }: { strands: string[] }) {
  return (
    <span className="flex gap-1">
      {strands.map((s) => {
        const st = STRANDS[s as keyof typeof STRANDS];
        return st ? (
          <span key={s} title={st.name} className="grid size-6 place-items-center rounded-md text-[11px] font-bold text-white" style={{ background: st.color }}>
            {s}<span className="sr-only"> ({st.name})</span>
          </span>
        ) : null;
      })}
    </span>
  );
}

/** The ordered lesson list from the class syllabus. `done` marks lessons as finished. */
export function SyllabusUnits({ curriculum, color, done, compact }: {
  curriculum: Curriculum; color: string; done?: Set<string>; compact?: boolean;
}) {
  return (
    <div className="space-y-6">
      {curriculum.units.map((u) => (
        <section key={u.title} className="card overflow-hidden">
          <h3 className="flex items-center gap-2 border-b border-line px-5 py-3.5 font-bold">
            <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden />
            {u.title === "Lessons" ? "Start here" : u.title}
          </h3>
          <ol className="divide-y divide-line">
            {u.lessons.map((l) => {
              const isDone = done?.has(l.n);
              return (
                <li key={l.n} className="flex items-start gap-4 px-5 py-3.5">
                  <span className={clsx("mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold",
                    isDone ? "bg-ok text-white" : "bg-sunk text-ink-2")}>{isDone ? <Check className="size-4" /> : l.n}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{l.title.replace(/`/g, "")}</p>
                    {!compact && <p className="text-sm text-ink-2">{l.goal.replace(/`/g, "")}</p>}
                    {l.experiments && l.experiments !== "n/a" && l.experiments !== "—" && (
                      <p className="mt-1 text-xs text-ink-3">Lab: {l.experiments}</p>
                    )}
                  </div>
                  <StrandChips strands={l.strands} />
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
