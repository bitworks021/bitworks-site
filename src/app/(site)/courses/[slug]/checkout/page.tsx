import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { env } from "@/lib/env";
import { getCatalogCourse, getMyCourseIds } from "@/lib/catalog";
import { Alert } from "@/components/ui";
import { CheckoutClient } from "@/components/checkout-client";

export const metadata: Metadata = { title: "Checkout" };

export default async function CourseCheckoutPage({ params }: PageProps<"/courses/[slug]/checkout">) {
  const { slug } = await params;
  const v = await requireViewer(`/courses/${slug}/checkout`);
  const c = await getCatalogCourse(slug);
  if (!c) notFound();
  if (c.grade) redirect(`/checkout/${c.grade}`);              // class labs use the class checkout
  if (v.role !== "student" || !v.student) {
    return <div className="mx-auto max-w-xl px-4 py-16"><Alert tone="warn" title="Student account needed">Courses are bought from the student&apos;s own account. Sign in with the student account, or register the student first.</Alert></div>;
  }
  if ((await getMyCourseIds(v.id)).has(c.id)) redirect(`/learn/course/${c.slug}`);
  const s = v.student;

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold">Enrol in {c.title}</h1>
      <p className="mt-2 text-ink-2">{c.price_paise ? "The course opens as soon as your payment is done. UPI, cards, net banking and wallets, by Razorpay." : "This course is free. Confirm to enrol."}</p>
      <CheckoutClient
        paymentsOpen={env.paymentsOpen()}
        color={c.color}
        listPrice={c.price_paise}
        lineLabel={c.title}
        details={[
          ["Student", `${s.first_name} ${s.last_name}`],
          ["School", s.school_name],
          ["Course", c.title],
          ...(c.duration ? [["Duration", c.duration] as [string, string]] : []),
          ["Confirmation goes to", s.parent_email],
        ]}
        perks={c.highlights.length ? c.highlights.slice(0, 4) : ["Secure online payment", "Confirmation by email"]}
        quoteUrl={`/api/courses/quote?course=${c.id}`}
        orderUrl="/api/courses/order"
        orderBody={{ courseId: c.id }}
        verifyUrl="/api/courses/verify"
        successHref={`/dashboard?enrolled=${encodeURIComponent(c.slug)}`}
      />
    </div>
  );
}
