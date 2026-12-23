"use client";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FieldLabel } from "@puckeditor/core";
import type { Picture } from "@/lib/page-builder/types";
import { safeHref } from "@/lib/page-builder/safe";

const box = "w-full rounded-lg border border-line-2 bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none";
const btn = "rounded-full border border-line-2 bg-white px-3.5 py-1.5 text-sm font-semibold text-ink hover:border-brand hover:text-brand disabled:opacity-50";

/** Makes a large photo at most 2000 px wide, so phone pictures upload and load quickly. GIFs stay as they are. */
async function shrink(file: File): Promise<File> {
  if (file.type === "image/gif" || !file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 600_000) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.85));
  return blob && blob.size < file.size ? new File([blob], file.name, { type: blob.type }) : file;
}

type Stored = { name: string; url: string };

export function PictureField({ value, onChange, readOnly }: { value?: Picture; onChange: (v: Picture) => void; readOnly?: boolean }) {
  const v = value ?? { src: "", alt: "" };
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [library, setLibrary] = useState<Stored[] | "loading" | null>(null);

  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", await shrink(file));
      const res = await fetch("/api/admin/media", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message);
      onChange({ ...v, src: body.url });
    } catch (e) {
      setError((e instanceof Error && e.message) || "Could not upload the picture.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  const browse = async () => {
    setLibrary("loading");
    setError("");
    const res = await fetch("/api/admin/media").catch(() => null);
    const body = await res?.json().catch(() => null);
    if (res?.ok) return setLibrary(body.pictures);
    setLibrary(null);
    setError(body?.message ?? "Could not open the library.");
  };

  return (
    <FieldLabel label="Picture" el="div" readOnly={readOnly}>
      <div className="space-y-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small preview of any address */}
        {v.src && <img src={v.src} alt="" className="max-h-40 w-full rounded-lg border border-line object-contain" />}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} disabled={busy || readOnly} onClick={() => input.current?.click()}>{busy ? "Uploading…" : "Upload"}</button>
          <button type="button" className={btn} disabled={readOnly} onClick={browse}>Library</button>
          {v.src && <button type="button" className={btn} disabled={readOnly} onClick={() => onChange({ src: "", alt: "" })}>Remove</button>}
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden aria-label="Choose a picture to upload" onChange={(e) => void upload(e.target.files?.[0])} />
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-bad">{error}</p>}
        <label className="block text-xs text-ink-2">Or paste its web address
          <input className={box} value={v.src} readOnly={readOnly} placeholder="https://…" onChange={(e) => onChange({ ...v, src: e.target.value })} />
        </label>
        {v.src && (
          <label className="block text-xs text-ink-2">Describe it, for people who cannot see it
            <input className={box} value={v.alt} maxLength={200} readOnly={readOnly} onChange={(e) => onChange({ ...v, alt: e.target.value })} />
          </label>
        )}
      </div>
      {library && createPortal(
        <div role="dialog" aria-modal="true" aria-label="Picture library" onKeyDown={(e) => e.key === "Escape" && setLibrary(null)}
          className="fixed inset-0 z-[1000] grid place-items-center bg-ink/60 p-4" onClick={(e) => e.target === e.currentTarget && setLibrary(null)}>
          <div className="max-h-[80dvh] w-full max-w-3xl overflow-y-auto rounded-[20px] bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold">Picture library</h2>
              <button type="button" autoFocus className={btn} onClick={() => setLibrary(null)}>Close</button>
            </div>
            {library === "loading" ? <p>Loading…</p> : !library.length ? <p>No pictures yet. Upload the first one.</p> : (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3">
                {library.map((p) => (
                  <li key={p.name}>
                    <button type="button" className="block w-full overflow-hidden rounded-xl border-2 border-line hover:border-brand" onClick={() => { onChange({ ...v, src: p.url }); setLibrary(null); }}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- library thumbnail */}
                      <img src={p.url} alt={p.name} loading="lazy" className="aspect-square w-full object-cover" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>, document.body)}
    </FieldLabel>
  );
}

export function LinkField({ id, value, onChange, links, readOnly }: {
  id: string; value?: string; onChange: (v: string) => void; links: { href: string; label: string }[]; readOnly?: boolean;
}) {
  const bad = Boolean(value) && !safeHref(value);
  return (
    <FieldLabel label="Where the link goes" readOnly={readOnly}>
      <input list={`${id}-links`} className={box} value={value ?? ""} readOnly={readOnly} placeholder="/courses or https://…" aria-invalid={bad} onChange={(e) => onChange(e.target.value)} />
      <datalist id={`${id}-links`}>{links.map((l) => <option key={l.href} value={l.href}>{l.label}</option>)}</datalist>
      {bad && <p className="mt-1 text-xs font-semibold text-bad">Start with / for a page on this website, or https:// for another one.</p>}
    </FieldLabel>
  );
}
