import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Grade } from "@/lib/config";

export type Material = { id: string; title: string; note: string; url: string; position: number };

/** A course's lessons and links. The caller must first check that the viewer may open the course. */
export async function getMaterials(courseId: string): Promise<Material[]> {
  const { data } = await createAdminClient().from("course_materials").select("id, title, note, url, position")
    .eq("course_id", courseId).order("position").order("created_at");
  return (data ?? []) as Material[];
}

/** The same for a class lab, whose course page is found by its class. */
export async function getClassMaterials(grade: Grade): Promise<Material[]> {
  const { data } = await createAdminClient().from("catalog_courses").select("id").eq("grade", grade).maybeSingle();
  return data ? getMaterials(data.id) : [];
}
