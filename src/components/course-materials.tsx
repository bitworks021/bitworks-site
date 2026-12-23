import { ExternalLink } from "lucide-react";
import type { Material } from "@/lib/materials";
import { safeHref, youtubeId } from "@/lib/page-builder/safe";
import { buttonClass } from "@/components/ui";

/** Lessons and links of a course the viewer has access to. */
export function CourseMaterials({ items }: { items: Material[] }) {
  return (
    <ol className="space-y-4">
      {items.map((m, i) => {
        const video = youtubeId(m.url), href = m.url ? safeHref(m.url) : null;
        return (
          <li key={m.id} className="card p-5 sm:p-6">
            <h3 className="text-xl font-bold">{i + 1}. {m.title}</h3>
            {m.note && <p className="mt-2 whitespace-pre-line text-ink-2">{m.note}</p>}
            {video
              ? <iframe src={`https://www.youtube-nocookie.com/embed/${video}`} title={m.title} loading="lazy" allowFullScreen className="mt-4 aspect-video w-full rounded-2xl bg-ink" />
              : href && <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "md", "mt-4")}>Open <span className="sr-only">{m.title} in a new tab</span><ExternalLink className="size-4" aria-hidden /></a>}
          </li>
        );
      })}
    </ol>
  );
}
