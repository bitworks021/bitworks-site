import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getSitePage } from "@/lib/pages";
import { PageView } from "@/components/page-view";

export async function generateMetadata({ params }: PageProps<"/pages/[slug]">): Promise<Metadata> {
  const page = await getSitePage((await params).slug);
  return page ? { title: page.data.root.props.title, description: page.data.root.props.description } : { title: "Page not found" };
}

/** A web page that admins made with the page builder. */
export default async function SitePage({ params }: PageProps<"/pages/[slug]">) {
  await connection();
  const page = await getSitePage((await params).slug);
  if (!page) notFound();
  return <PageView data={page.data} />;
}
