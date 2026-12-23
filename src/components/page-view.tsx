import { Render } from "@puckeditor/core/rsc";
import type { Config } from "@puckeditor/core";
import { getCatalog, type CatalogCourse } from "@/lib/catalog";
import { getCurriculum } from "@/lib/courses";
import { makeConfig } from "@/lib/page-builder/config";
import { cleanHtml } from "@/lib/page-builder/safe";
import type { CourseStep, PageData, PageMeta } from "@/lib/page-builder/types";

const config = makeConfig() as unknown as Config;
// Formatted text arrives as HTML. It is cut down to the editor's own tags before it is shown.
const richtext = ({ value }: { value: unknown }) => <div dangerouslySetInnerHTML={{ __html: cleanHtml(typeof value === "string" ? value : "") }} />;

/** Everything the blocks need besides what the admin typed. */
export async function pageMeta(course: CatalogCourse | null, step: CourseStep): Promise<PageMeta> {
  const [courses, curriculum] = await Promise.all([getCatalog(), course?.grade ? getCurriculum(course.grade) : null]);
  return { course, step, curriculum, courses };
}

/** A page made with the page builder. */
export async function PageView({ data, course = null, step = {} }: { data: PageData; course?: CatalogCourse | null; step?: CourseStep }) {
  return <Render config={config} data={data} metadata={await pageMeta(course, step)} fieldTransforms={{ richtext }} />;
}
