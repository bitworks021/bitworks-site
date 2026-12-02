import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Schools are not a separate list: a school is the school name students gave when registering.
 * Names are matched ignoring case and extra spaces (same rule as public.school_key in the database).
 */
export const schoolKey = (name: string | null | undefined) => (name ?? "").trim().replace(/\s+/g, " ").toLowerCase();

export type SchoolSummary = {
  key: string;
  /** The spelling most students used. */
  name: string;
  /** Other spellings that match the same school. */
  spellings: string[];
  cities: string[];
  students: number;
  byGrade: Record<number, number>;
};

/** Every school that has at least one registered student, most students first. Server only. */
export async function getSchools(): Promise<SchoolSummary[]> {
  const { data } = await createAdminClient().from("students").select("school_name, school_city, grade");
  const map = new Map<string, { names: Map<string, number>; cities: Set<string>; students: number; byGrade: Record<number, number> }>();
  for (const r of data ?? []) {
    const key = schoolKey(r.school_name);
    if (!key) continue;
    const e = map.get(key) ?? { names: new Map<string, number>(), cities: new Set<string>(), students: 0, byGrade: {} as Record<number, number> };
    const g = Number(r.grade);
    const n = String(r.school_name).trim().replace(/\s+/g, " ");
    e.names.set(n, (e.names.get(n) ?? 0) + 1);
    if (r.school_city) e.cities.add(String(r.school_city).trim());
    e.students++;
    e.byGrade[g] = (e.byGrade[g] ?? 0) + 1;
    map.set(key, e);
  }
  return [...map.entries()].map(([key, e]) => {
    const spellings = [...e.names.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
    return { key, name: spellings[0], spellings, cities: [...e.cities], students: e.students, byGrade: e.byGrade };
  }).sort((a, b) => b.students - a.students || a.name.localeCompare(b.name));
}
