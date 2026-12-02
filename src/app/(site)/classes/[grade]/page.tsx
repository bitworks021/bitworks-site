import { notFound, permanentRedirect } from "next/navigation";
import { isGrade, type Grade } from "@/lib/config";
import { classCourseSlug } from "@/lib/catalog";

/** Old class pages now live in the course catalog (/courses/<slug>). Keeps old links working. */
export default async function ClassPage({ params }: PageProps<"/classes/[grade]">) {
  const { grade } = await params;
  if (!isGrade(grade)) notFound();
  permanentRedirect(`/courses/${await classCourseSlug(Number(grade) as Grade)}`);
}
