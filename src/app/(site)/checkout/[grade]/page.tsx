import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { env } from "@/lib/env";
import { classMeta, isGrade, type Grade } from "@/lib/config";
import { quote } from "@/lib/pricing";
import { formatDate, purchaseYear } from "@/lib/academic-year";
import { CheckoutClient } from "@/components/checkout-client";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage({ params }: PageProps<"/checkout/[grade]">) {
  const { grade: g } = await params;
  if (!isGrade(g)) notFound();
  const grade = Number(g) as Grade;
  const v = await requireViewer(`/checkout/${grade}`);
  if (v.role !== "student" || !v.student) redirect("/dashboard");
  // A student may take several classes; only a class they already have for this year is blocked.
  const ay = purchaseYear();
  if (v.enrolments.some((e) => e.grade === grade && e.academic_year === ay.label)) redirect(`/learn/${grade}`);
  const q = await quote(grade);
  if (!q) notFound();
  const s = v.student;

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold">Pay for Class {grade}</h1>
      <p className="mt-2 text-ink-2">The class opens as soon as your payment is done. UPI, cards, net banking and wallets, by Razorpay.</p>
      <CheckoutClient
        paymentsOpen={env.paymentsOpen()}
        color={classMeta[grade].color}
        listPrice={q.listPrice}
        lineLabel={`Class ${grade} · ${ay.label}`}
        details={[
          ["Student", `${s.first_name} ${s.last_name}`],
          ["School", s.school_name],
          ["Course", q.title],
          ["Access", `${ay.label}, until ${formatDate(ay.validUntil)}`],
          ["Payment confirmation goes to", s.parent_email],
        ]}
        perks={["Full lab for the academic year", "Lesson plan & progress tracking", "Work saved across computers", "7-day refund policy"]}
        quoteUrl={`/api/checkout/quote?grade=${grade}`}
        orderUrl="/api/checkout/order"
        orderBody={{ grade }}
        verifyUrl="/api/checkout/verify"
        successHref={`/dashboard?class=${grade}&paid=1`}
      />
    </div>
  );
}
