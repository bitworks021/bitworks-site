import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, Pencil, Plus } from "lucide-react";
import { adminDb } from "@/lib/admin-db";
import { formatDate } from "@/lib/academic-year";
import { Alert, Badge, Button, Card, LinkButton } from "@/components/ui";
import { deletePage, deleteTemplate, unpublishPage } from "./actions";
import { ConfirmButton } from "./confirm-button";

export const metadata: Metadata = { title: "Pages" };

const iconLink = "grid size-9 place-items-center rounded-xl text-ink-2 hover:bg-sunk hover:text-ink";

export default async function AdminPagesPage() {
  const db = await adminDb();
  const [{ data: pages, error }, { data: courses }, { data: templates }] = await Promise.all([
    db.from("site_pages").select("id, title, slug, course_id, revision, published_revision, published_at, updated_at").order("updated_at", { ascending: false }),
    db.from("catalog_courses").select("id, title, slug, emoji, is_published").order("sort_order"),
    db.from("page_templates").select("id, name, description").order("name"),
  ]);
  const undesigned = (courses ?? []).filter((c) => !pages?.some((p) => p.course_id === c.id));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Pages</h1>
          <p className="mt-1 text-ink-2">Design course pages and other web pages from templates and blocks, then publish them.</p>
        </div>
        {!error && <LinkButton href="/admin/pages/new"><Plus className="size-4" /> New page</LinkButton>}
      </div>

      {error ? (
        <div className="mt-6">
          <Alert tone="warn" title="The page builder is not set up yet">
            Run <code>supabase/migrations/20261220090000_page_builder.sql</code> in the Supabase SQL editor, then reload this page.
          </Alert>
        </div>
      ) : (
        <>
          <Card className="mt-6 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-sunk text-left text-ink-3">
                <tr>
                  <th className="px-4 py-3 font-medium">Page</th><th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Last change</th><th className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(pages ?? []).map((p) => {
                  const c = p.course_id ? courses?.find((x) => x.id === p.course_id) : null;
                  const name: string = c?.title ?? p.title;
                  const path = p.course_id ? `/courses/${c?.slug ?? ""}` : `/pages/${p.slug}`;
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-3"><Link href={`/admin/design/${p.id}`} className="font-semibold hover:text-brand">{name}<span className="block text-xs font-normal text-ink-3">{path}</span></Link></td>
                      <td className="px-4 py-3">
                        <span className="flex flex-wrap gap-1">
                          {p.published_at ? <Badge color="var(--ok)">Published</Badge> : <Badge color="var(--ink-3)">Draft</Badge>}
                          {p.published_at && p.revision !== p.published_revision && <Badge color="var(--ink-2)">Newer draft</Badge>}
                          {p.published_at && c && !c.is_published && <Badge color="var(--ink-2)">Course is a draft</Badge>}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-2">{formatDate(p.updated_at.slice(0, 10))}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <form action={deletePage}>
                            <input type="hidden" name="id" value={p.id} />
                            <ConfirmButton ask={`Delete the design of “${name}” and all its versions?${p.course_id ? " The course stays and goes back to the standard page." : ""}`}>Delete</ConfirmButton>
                          </form>
                          {p.published_at && <form action={unpublishPage}><input type="hidden" name="id" value={p.id} /><Button variant="ghost" size="sm">Unpublish</Button></form>}
                          <Link href={`/admin/design/${p.id}`} className={iconLink} aria-label={`Design ${name}`}><Pencil className="size-4" /></Link>
                          {p.published_at && <Link href={path} target="_blank" className={iconLink} aria-label={`View ${name}`}><ExternalLink className="size-4" /></Link>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!pages?.length && <tr><td colSpan={4} className="px-4 py-10 text-center text-ink-3">No designed pages yet. Start with a course below, or make a new page.</td></tr>}
              </tbody>
            </table>
          </Card>

          {undesigned.length > 0 && (
            <section className="mt-8">
              <h2 className="text-xl font-bold">Courses on the standard page</h2>
              <p className="mt-1 text-sm text-ink-2">These work already. Design one to give it its own look.</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {undesigned.map((c) => <li key={c.id}><LinkButton href={`/admin/pages/new?course=${c.id}`} variant="secondary" size="sm">{c.emoji} {c.title}</LinkButton></li>)}
              </ul>
            </section>
          )}

          {Boolean(templates?.length) && (
            <section className="mt-8">
              <h2 className="text-xl font-bold">Your templates</h2>
              <Card className="mt-4">
                <ul className="divide-y divide-line">
                  {templates!.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-4 px-4 py-3">
                      <div><p className="font-semibold">{t.name}</p>{t.description && <p className="text-sm text-ink-2">{t.description}</p>}</div>
                      <form action={deleteTemplate}><input type="hidden" name="id" value={t.id} /><ConfirmButton ask={`Delete the template “${t.name}”? Pages made from it stay as they are.`}>Delete</ConfirmButton></form>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          )}
        </>
      )}
    </div>
  );
}
