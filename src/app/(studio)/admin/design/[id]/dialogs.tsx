"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PageData } from "@/lib/page-builder/types";
import { buttonClass } from "@/components/ui";
import { listVersions, savePageSettings, saveTemplate, type PageVersion } from "@/app/(site)/admin/pages/actions";

function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} className="m-auto w-[min(92vw,480px)] rounded-[20px] bg-elev p-6 text-ink backdrop:bg-ink/60">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold">{title}</h2>
        <button type="button" onClick={onClose} className={buttonClass("ghost", "sm")}>Close</button>
      </div>
      {children}
    </dialog>
  );
}
const ErrorText = ({ children }: { children: string }) => (children ? <p role="alert" className="text-sm font-semibold text-bad">{children}</p> : null);

export function HistoryDialog({ pageId, onRestore, onClose }: { pageId: string; onRestore: (id: string) => Promise<void>; onClose: () => void }) {
  const [versions, setVersions] = useState<PageVersion[] | "loading" | "failed">("loading");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let on = true;
    listVersions(pageId).then((v) => { if (on) setVersions(v); }, () => { if (on) setVersions("failed"); });
    return () => { on = false; };
  }, [pageId]);
  return (
    <Dialog title="Published versions" onClose={onClose}>
      <p className="mb-4 text-sm text-ink-2">Bringing a version back replaces your draft. The website changes only when you publish.</p>
      {versions === "loading" ? <p>Loading…</p> : versions === "failed" ? <ErrorText>Could not load the versions.</ErrorText> : !versions.length ? <p>This page has not been published yet.</p> : (
        <ul className="max-h-[50dvh] divide-y divide-line overflow-y-auto">
          {versions.map((v, i) => (
            <li key={v.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span>{new Date(v.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}<span className="block text-ink-3">{v.by}{i === 0 && " · newest"}</span></span>
              <button type="button" disabled={busy} className={buttonClass("secondary", "sm")} onClick={() => { setBusy(true); void onRestore(v.id).finally(() => setBusy(false)); }}>Bring back</button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

export function TemplateDialog({ getData, onClose, onDone }: { getData: () => PageData; onClose: () => void; onDone: (text: string) => void }) {
  const [error, setError] = useState("");
  const save = async (f: FormData) => {
    const res = await saveTemplate(String(f.get("name")), String(f.get("description")), getData()).catch(() => ({ ok: false, message: "Could not save the template." }));
    if (res.ok) onDone(res.message);
    else setError(res.message);
  };
  return (
    <Dialog title="Save as template" onClose={onClose}>
      <form action={save} className="space-y-4">
        <p className="text-sm text-ink-2">Keeps these blocks, so other pages can start from them.</p>
        <ErrorText>{error}</ErrorText>
        <label className="block text-sm font-semibold">Template name<input name="name" required minLength={2} maxLength={60} className="input mt-1" /></label>
        <label className="block text-sm font-semibold">What it is for (optional)<input name="description" maxLength={200} className="input mt-1" /></label>
        <button className={buttonClass()}>Save template</button>
      </form>
    </Dialog>
  );
}

export type PageSettings = { slug: string; inFooter: boolean };
export function SettingsDialog({ pageId, value, onClose, onDone }: { pageId: string; value: PageSettings; onClose: () => void; onDone: (v: PageSettings, text: string) => void }) {
  const [error, setError] = useState("");
  const save = async (f: FormData) => {
    const inFooter = f.get("footer") === "on";
    const res = await savePageSettings(pageId, String(f.get("slug")), inFooter).catch(() => ({ ok: false, message: "Could not save the settings.", slug: undefined }));
    if (res.ok && res.slug) onDone({ slug: res.slug, inFooter }, res.message);
    else setError(res.message);
  };
  return (
    <Dialog title="Page settings" onClose={onClose}>
      <form action={save} className="space-y-4">
        <ErrorText>{error}</ErrorText>
        <label className="block text-sm font-semibold">Page address, after /pages/<input name="slug" required maxLength={60} defaultValue={value.slug} className="input mt-1" /></label>
        <p className="text-sm text-ink-2">If you change it, links to the old address stop working.</p>
        <label className="flex items-center gap-2.5 font-semibold"><input type="checkbox" name="footer" defaultChecked={value.inFooter} className="size-5 accent-[var(--brand)]" /> Link to it at the bottom of every page</label>
        <button className={buttonClass()}>Save settings</button>
      </form>
    </Dialog>
  );
}
