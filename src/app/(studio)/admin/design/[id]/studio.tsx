"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Puck, type Config, type Data } from "@puckeditor/core";
import "@puckeditor/core/no-external.css";
import { makeConfig } from "@/lib/page-builder/config";
import type { PageData, PageMeta, Picture } from "@/lib/page-builder/types";
import { buttonClass } from "@/components/ui";
import { publishPage, readVersion, saveDraft } from "@/app/(site)/admin/pages/actions";
import { HistoryDialog, SettingsDialog, TemplateDialog } from "./dialogs";
import { LinkField, PictureField } from "./fields";

type Props = {
  page: { id: string; slug: string | null; inFooter: boolean; revision: number; publishedRevision: number | null };
  name: string; course: { id: string; slug: string } | null; draft: PageData; meta: PageMeta; links: { href: string; label: string }[];
};
type Status = "saved" | "dirty" | "saving" | "failed" | "conflict";
const STATUS: Record<Status, string> = { saved: "Draft saved", dirty: "Not saved yet", saving: "Saving…", failed: "Not saved", conflict: "Changed in another window" };
const AUTOSAVE_MS = 2000;
const VIEWPORTS = [
  { width: 390, label: "Phone", icon: "Smartphone" as const }, { width: 820, label: "Tablet", icon: "Tablet" as const }, { width: 1280, label: "Computer", icon: "Monitor" as const },
];
const NO_HEADER = { header: () => <></> };          // the editor's own header is replaced by ours

export function Studio({ page, name, course, draft, meta, links }: Props) {
  const [initial, setInitial] = useState({ key: 0, data: draft });          // a new key reloads the editor with other content
  const [status, setStatus] = useState<Status>("saved");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [revisions, setRevisions] = useState({ live: page.publishedRevision, draft: page.revision });
  const [publishing, setPublishing] = useState(false);
  const [dialog, setDialog] = useState<"history" | "template" | "settings" | null>(null);
  const [settings, setSettings] = useState({ slug: page.slug ?? "", inFooter: page.inFooter });

  const latest = useRef<PageData>(draft);              // what is on screen
  const saved = useRef(JSON.stringify(draft));         // what the server has…
  const revision = useRef(page.revision);              // …and the revision it was saved as
  const blocked = useRef(false);                       // someone else changed the page: stop saving
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const running = useRef<Promise<boolean> | null>(null);
  const unsaved = () => JSON.stringify(latest.current) !== saved.current;

  /** Saves until the server has exactly what is on screen. Only one save runs at a time. */
  const flush = useCallback((): Promise<boolean> => {
    clearTimeout(timer.current);
    if (blocked.current) return Promise.resolve(false);
    if (running.current) return running.current;
    const run = async () => {
      while (JSON.stringify(latest.current) !== saved.current) {
        setStatus("saving");
        const sent = latest.current;
        const res = await saveDraft(page.id, sent, revision.current)
          .catch(() => ({ ok: false as const, conflict: false, message: "Could not save. Check your internet connection." }));
        if (!res.ok) {
          blocked.current = Boolean(res.conflict);
          setStatus(res.conflict ? "conflict" : "failed");
          setMessage({ ok: false, text: res.message });
          return false;
        }
        revision.current = res.revision;
        saved.current = JSON.stringify(sent);
        setRevisions((r) => ({ ...r, draft: res.revision }));
      }
      setStatus("saved");
      return true;
    };
    running.current = run().finally(() => { running.current = null; });
    return running.current;
  }, [page.id]);

  const onChange = useCallback((data: Data) => {
    latest.current = { root: { props: data.root.props }, content: data.content } as unknown as PageData;
    if (blocked.current || JSON.stringify(latest.current) === saved.current) return;
    setStatus("dirty");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), AUTOSAVE_MS);
  }, [flush]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (!blocked.current && JSON.stringify(latest.current) !== saved.current) e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => { removeEventListener("beforeunload", warn); clearTimeout(timer.current); };
  }, []);

  const publish = async () => {
    setPublishing(true);
    setMessage(null);
    try {
      if (!(await flush())) return;
      const sent = revision.current;
      const res = await publishPage(page.id, sent);
      setMessage({ ok: res.ok, text: res.message });
      if (res.ok) setRevisions((r) => ({ ...r, live: sent }));
    } catch {
      setMessage({ ok: false, text: "Could not publish. Check your internet connection." });
    } finally {
      setPublishing(false);
    }
  };
  const preview = async () => {
    const tab = window.open("about:blank", "_blank");                        // opened now, so the browser does not block it
    if (!(await flush())) return tab?.close();
    if (tab) tab.location.href = `/preview/${page.id}`;
  };
  const restore = async (versionId: string) => {
    const data = await readVersion(page.id, versionId).catch(() => null);
    setDialog(null);
    if (!data) return setMessage({ ok: false, text: "Could not open this version." });
    latest.current = data;
    setInitial((i) => ({ key: i.key + 1, data }));
    if (await flush()) setMessage({ ok: true, text: "The earlier version is now your draft. Publish it to put it on the website." });
  };

  const config = useMemo(() => makeConfig({
    onCoursePage: Boolean(course),
    courses: meta.courses.filter((c) => c.id !== course?.id).map((c) => ({ id: c.id, title: c.title })),
    image: { type: "custom", label: "Picture", render: ({ value, onChange: set, readOnly }) => <PictureField value={value as Picture} onChange={set} readOnly={readOnly} /> },
    link: { type: "custom", label: "Link", render: ({ id, value, onChange: set, readOnly }) => <LinkField id={id} value={value as string} onChange={set} links={links} readOnly={readOnly} /> },
  }) as unknown as Config, [course, meta, links]);

  const path = course ? `/courses/${course.slug}` : `/pages/${settings.slug}`;
  const published = revisions.live !== null;
  const upToDate = revisions.live === revisions.draft && status === "saved";
  const small = buttonClass("secondary", "sm");

  return (
    <div className="flex h-dvh flex-col bg-bg">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-sun px-4 py-2.5">
        <Link href="/admin/pages" className="rounded-full px-3 py-1.5 text-sm font-bold hover:bg-ink hover:text-white"
          onNavigate={(e) => { if (unsaved() && !confirm("Your last change is not saved yet. Leave anyway?")) e.preventDefault(); }}>← Pages</Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold leading-tight">{name}</h1>
          <p className="flex flex-wrap gap-x-3 text-xs font-semibold" aria-live="polite">
            <span>{path}</span><span>{STATUS[status]}</span>
            <span>{!published ? "Not published" : upToDate ? "Published" : "Published, with newer changes in the draft"}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {status === "failed" && <button type="button" className={buttonClass("danger", "sm")} onClick={() => void flush()}>Try saving again</button>}
          {status === "conflict" && <button type="button" className={buttonClass("danger", "sm")} onClick={() => location.reload()}>Reload</button>}
          {course ? <a href={`/admin/courses/${course.id}`} target="_blank" className={small}>Course details</a>
            : <button type="button" className={small} onClick={() => setDialog("settings")}>Settings</button>}
          <button type="button" className={small} onClick={() => setDialog("history")}>History</button>
          <button type="button" className={small} onClick={() => setDialog("template")}>Save as template</button>
          <button type="button" className={small} onClick={() => void preview()}>Preview</button>
          <button type="button" className={buttonClass("primary", "sm")} disabled={publishing || upToDate || status === "conflict"} onClick={() => void publish()}>{publishing ? "Publishing…" : "Publish"}</button>
        </div>
      </header>
      {message && (
        <div role={message.ok ? "status" : "alert"} className={`flex items-center justify-between gap-4 px-4 py-2 text-sm font-semibold text-white ${message.ok ? "bg-brand" : "bg-[#b91c1c]"}`}>
          <span>{message.text} {message.ok && published && <a href={path} target="_blank" className="underline">Open the page</a>}</span>
          <button type="button" onClick={() => setMessage(null)} className="rounded-full px-2 py-0.5 hover:bg-white/20">Close</button>
        </div>
      )}
      <div className="min-h-0 flex-1">
        <Puck key={initial.key} config={config} data={initial.data as unknown as Data} metadata={meta} onChange={onChange} overrides={NO_HEADER} viewports={VIEWPORTS} height="100%" />
      </div>
      {dialog === "history" && <HistoryDialog pageId={page.id} onRestore={restore} onClose={() => setDialog(null)} />}
      {dialog === "template" && <TemplateDialog getData={() => latest.current} onClose={() => setDialog(null)} onDone={(text) => { setDialog(null); setMessage({ ok: true, text }); }} />}
      {dialog === "settings" && <SettingsDialog pageId={page.id} value={settings} onClose={() => setDialog(null)} onDone={(v, text) => { setSettings(v); setDialog(null); setMessage({ ok: true, text }); }} />}
    </div>
  );
}
