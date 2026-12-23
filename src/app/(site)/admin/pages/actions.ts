"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCourseForAdmin } from "@/lib/catalog";
import { notSetUp } from "@/lib/pages";
import { buildTemplate, BUILT_IN, fillSaved } from "@/lib/page-builder/templates";
import { leftoverFiller, parsePage } from "@/lib/page-builder/validate";
import type { PageData } from "@/lib/page-builder/types";
import type { FormState } from "@/app/(auth)/actions";

/** Every action checks the admin role first, then uses the service client. */
async function adminCtx() {
  const v = await requireRole(["admin"], "/admin/pages");
  const db = createAdminClient();
  const audit = (action: string, target: string, details: Record<string, unknown> = {}) =>
    db.from("audit_log").insert({ actor: v.id, action, target, details });
  return { db, audit, userId: v.id };
}
type Db = ReturnType<typeof createAdminClient>;

const isId = (v: unknown): v is string => z.uuid().safeParse(v).success;
const formId = (form: FormData) => z.uuid().parse(form.get("id"));
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");
const SETUP = "The page builder is not set up in the database yet. Run supabase/migrations/20261220090000_page_builder.sql first.";
const INVALID = "This page could not be saved. It may be too large: remove some blocks and try again.";

/** Refreshes the public pages a change can show up on. The footer lists pages everywhere. */
async function refresh(db: Db, page: { slug: string | null; course_id: string | null }) {
  if (page.course_id) {
    const { data } = await db.from("catalog_courses").select("slug").eq("id", page.course_id).maybeSingle();
    if (data) revalidatePath(`/courses/${data.slug}`);
  } else revalidatePath("/", "layout");
  revalidatePath("/admin/pages");
}

/** Creates a page from a template and opens it in the editor. */
export async function createPage(_: FormState, form: FormData): Promise<FormState> {
  const { db, audit } = await adminCtx();
  const template = String(form.get("template") ?? "");
  const asked = form.get("course");
  const courseId = isId(asked) ? asked : null;
  const course = courseId ? await getCourseForAdmin(courseId) : null;
  if (asked && !course) return { message: "This course no longer exists." };

  const title = course ? course.title : String(form.get("title") ?? "").trim();
  if (!title || title.length > 120) return { errors: { title: "Give the page a name of up to 120 letters." }, message: "Please fix the highlighted fields." };
  const slug = course ? null : slugify(String(form.get("slug") ?? "") || title);
  if (slug === "") return { errors: { slug: "Use English letters, numbers and dashes, e.g. summer-camp" }, message: "Please fix the highlighted fields." };

  let draft: PageData | null = null;
  if (BUILT_IN.some((t) => t.id === template)) draft = buildTemplate(template, title, course);
  else if (isId(template)) {
    const { data } = await db.from("page_templates").select("data").eq("id", template).maybeSingle();
    const saved = data && parsePage(data.data);
    if (saved) draft = fillSaved(saved, title, course);
  }
  if (!draft) return { message: "Choose a template." };

  const { data, error } = await db.from("site_pages").insert({ course_id: courseId, slug, title, draft }).select("id").single();
  if (error || !data) {
    if (notSetUp(error)) return { message: SETUP };
    if (error?.code === "23505" && courseId) {
      const { data: existing } = await db.from("site_pages").select("id").eq("course_id", courseId).maybeSingle();
      if (existing) redirect(`/admin/design/${existing.id}`);
    }
    if (error?.code === "23505") return { errors: { slug: "Another page already uses this address." }, message: "Please fix the highlighted fields." };
    return { message: "Could not create the page. Please try again." };
  }
  await audit("page.create", data.id, { title, template, course: courseId });
  revalidatePath("/admin/pages");
  redirect(`/admin/design/${data.id}`);
}

export type SaveResult = { ok: true; revision: number } | { ok: false; conflict?: boolean; message: string };

/** Saves the draft. `revision` is the one the editor started from, so two admins cannot overwrite each other. */
export async function saveDraft(id: string, data: unknown, revision: number): Promise<SaveResult> {
  const { db } = await adminCtx();
  const draft = parsePage(data);
  if (!isId(id) || !Number.isInteger(revision) || !draft) return { ok: false, message: INVALID };
  const title = draft.root.props.title.trim();
  const { data: rows, error } = await db.from("site_pages")
    .update({ draft, revision: revision + 1, updated_at: new Date().toISOString(), ...(title && { title }) })
    .eq("id", id).eq("revision", revision).select("revision");
  if (error) return { ok: false, message: "Could not save. Please try again." };
  if (!rows?.length) return { ok: false, conflict: true, message: "This page was changed in another window. Reload to get the newest draft." };
  return { ok: true, revision: rows[0].revision };
}

export async function publishPage(id: string, revision: number): Promise<{ ok: boolean; message: string }> {
  const { db, audit, userId } = await adminCtx();
  if (!isId(id) || !Number.isInteger(revision)) return { ok: false, message: "This page no longer exists." };
  const { data: now } = await db.from("site_pages").select("draft").eq("id", id).maybeSingle();
  const draft = now && parsePage(now.draft);
  if (!draft) return { ok: false, message: "This page no longer exists." };
  const filler = leftoverFiller(draft);
  if (filler) return { ok: false, message: `The page still says “${filler}”. Replace that text or delete the block, then publish.` };
  const { error } = await db.rpc("publish_site_page", { p_id: id, p_revision: revision, p_actor: userId });
  if (error) return { ok: false, message: error.code === "40001" ? "This page was changed in another window. Reload, check it and publish again." : "Could not publish. Please try again." };
  await audit("page.publish", id);
  const { data: page } = await db.from("site_pages").select("slug, course_id").eq("id", id).single();
  if (page) await refresh(db, page);
  if (page?.course_id) {
    const { data: c } = await db.from("catalog_courses").select("is_published").eq("id", page.course_id).maybeSingle();
    if (c && !c.is_published) return { ok: true, message: "The design is published, but the course itself is still a draft. Tick “Published” in the course details to show it to visitors." };
  }
  return { ok: true, message: "Published. Visitors see this version now." };
}

export type PageVersion = { id: string; created_at: string; by: string };
export async function listVersions(id: string): Promise<PageVersion[]> {
  const { db } = await adminCtx();
  if (!isId(id)) return [];
  const { data } = await db.from("site_page_versions").select("id, created_at, created_by").eq("page_id", id).order("created_at", { ascending: false }).limit(50);
  const people = [...new Set((data ?? []).map((v) => v.created_by).filter(Boolean))];
  const { data: names } = people.length ? await db.from("profiles").select("id, full_name").in("id", people) : { data: [] };
  return (data ?? []).map((v) => ({ id: v.id, created_at: v.created_at, by: names?.find((n) => n.id === v.created_by)?.full_name || "Admin" }));
}

/** The content of an earlier version. The editor puts it in the draft; nothing goes live until it is published. */
export async function readVersion(pageId: string, versionId: string): Promise<PageData | null> {
  const { db } = await adminCtx();
  if (!isId(pageId) || !isId(versionId)) return null;
  const { data } = await db.from("site_page_versions").select("data").eq("id", versionId).eq("page_id", pageId).maybeSingle();
  return data ? parsePage(data.data) : null;
}

export async function saveTemplate(name: string, description: string, data: unknown): Promise<{ ok: boolean; message: string }> {
  const { db, audit, userId } = await adminCtx();
  const f = z.object({ name: z.string().trim().min(2).max(60), description: z.string().trim().max(200) }).safeParse({ name, description });
  if (!f.success) return { ok: false, message: "Give the template a name of 2 to 60 letters." };
  const page = parsePage(data);
  if (!page) return { ok: false, message: INVALID };
  const { data: row, error } = await db.from("page_templates").insert({ ...f.data, data: page, created_by: userId }).select("id").single();
  if (error) return { ok: false, message: error.code === "23505" ? "A template with this name already exists." : "Could not save the template." };
  await audit("template.create", row.id, { name: f.data.name });
  return { ok: true, message: "Template saved. It is offered when you create a new page." };
}

/** Address and footer link of a stand-alone page. These apply at once. */
export async function savePageSettings(id: string, slugInput: string, inFooter: boolean): Promise<{ ok: boolean; message: string; slug?: string }> {
  const { db, audit } = await adminCtx();
  const slug = slugify(String(slugInput));
  if (!isId(id) || !slug) return { ok: false, message: "Use English letters, numbers and dashes, e.g. summer-camp." };
  const { data, error } = await db.from("site_pages").update({ slug, in_footer: inFooter === true }).eq("id", id).is("course_id", null).select("id");
  if (error || !data?.length) return { ok: false, message: error?.code === "23505" ? "Another page already uses this address." : "Could not save the settings." };
  await audit("page.settings", id, { slug, inFooter });
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved.", slug };
}

/** Takes the page off the website. The draft and the earlier versions stay. */
export async function unpublishPage(form: FormData) {
  const { db, audit } = await adminCtx();
  const id = formId(form);
  const { data } = await db.from("site_pages").update({ published: null, published_at: null, published_revision: null }).eq("id", id).select("slug, course_id").maybeSingle();
  if (!data) return;
  await audit("page.unpublish", id);
  await refresh(db, data);
}

export async function deletePage(form: FormData) {
  const { db, audit } = await adminCtx();
  const id = formId(form);
  const { data } = await db.from("site_pages").delete().eq("id", id).select("slug, course_id, title").maybeSingle();
  if (!data) return;
  await audit("page.delete", id, { title: data.title, slug: data.slug });
  await refresh(db, data);
}

export async function deleteTemplate(form: FormData) {
  const { db, audit } = await adminCtx();
  const id = formId(form);
  const { data } = await db.from("page_templates").delete().eq("id", id).select("name").maybeSingle();
  if (data) await audit("template.delete", id, { name: data.name });
  revalidatePath("/admin/pages");
}
