import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { site } from "@/lib/config";
import { Alert } from "@/components/ui";

// NOTE: These are starting templates. Have them reviewed by a lawyer before going live.
const DOCS: Record<string, { title: string; sections: [string, string][] }> = {
  privacy: {
    title: "Privacy policy",
    sections: [
      ["Who we are", `${site.legalEntity} ("we") runs ${site.name}. Contact: ${site.supportEmail}.`],
      ["What we collect", "Student: name, date of birth, gender (optional), class, school, section and roll number. Residence address. Parents/guardian: names, mobile numbers, email. Account email and password (stored securely by our authentication provider). Payment records (amount, status, Razorpay reference; we never see full card or UPI details). Lab progress (which experiments were opened and saved code)."],
      ["What we do NOT collect", "Camera video, photos, face prints and voice recordings are processed only inside the browser on your computer. They are not uploaded to our servers. Speech recognition in some Class 7 projects uses the browser's own speech service (Chrome/Edge), which may send audio to that browser vendor."],
      ["Why we use it", "To create and secure the account, give access to the right class, process payments and receipts, save learning progress, send essential service messages and (only if you opted in) class updates."],
      ["Children and parental consent", "Accounts are created by a parent or legal guardian, who gives consent on registration (India's Digital Personal Data Protection Act, 2023). We do not show ads, track children for advertising or sell data."],
      ["Who can see it", "The student/parent account, administrators, and teachers assigned to the student's class (teachers see name, school and progress, not payment details). Service providers that host our database and process payments (Supabase, Razorpay) act on our instructions."],
      ["How long we keep it", "While the account is active and for up to 3 years after the last academic year, except payment records which we keep as long as tax law requires."],
      ["Your rights", "From the Account page you can view and download your data, correct details, and request deletion. You may withdraw consent at any time by requesting deletion. Contact our grievance officer at the email above."],
      ["Security", "Encrypted connections (HTTPS), row-level database security so each family can only read its own records, and payment handling by a PCI-DSS compliant gateway."],
    ],
  },
  terms: {
    title: "Terms of use",
    sections: [
      ["The service", `${site.name} provides online AI and coding courses for school students in Classes 3–8, delivered through browser-based labs.`],
      ["Accounts", "A parent or guardian creates and is responsible for the account. Registering is free and does not oblige you to buy a course. One account is for one student. Do not share sign-in details; the lab content is licensed for that student only."],
      ["Access", "Paying for a class gives the registered student access to that class for the academic year shown at checkout. Other courses open once they are paid for. A student can take several classes and courses."],
      ["Acceptable use", "Do not copy, resell or redistribute the course materials; attempt to access other students' data; or use camera activities to record people without their permission."],
      ["Changes", "We may improve lessons and labs during the year. We will tell you about important changes to these terms."],
      ["Liability", "The service is provided for education. We are not liable for indirect losses. Nothing here limits rights you have under Indian consumer law."],
      ["Governing law", "These terms are governed by the laws of India. (Add the jurisdiction city for your business.)"],
    ],
  },
  refunds: {
    title: "Refunds & cancellation",
    sections: [
      ["Full refund within 7 days", "If you are not happy, email us within 7 days of payment. If the student has opened fewer than 5 experiments, we refund the full amount."],
      ["After 7 days", "Fees are for the academic year and are not normally refundable after 7 days, except where required by law or if we cannot provide the service."],
      ["Duplicate or failed payments", "If you were charged twice or money was deducted for a failed payment, it is refunded automatically by Razorpay within 5–7 working days, or contact us."],
      ["How refunds are paid", "To the original payment method (UPI, card, net banking) within 5–7 working days after approval."],
    ],
  },
};

export async function generateMetadata({ params }: PageProps<"/legal/[doc]">): Promise<Metadata> {
  const { doc } = await params;
  return { title: DOCS[doc]?.title ?? "Legal" };
}

export default async function LegalPage({ params }: PageProps<"/legal/[doc]">) {
  const { doc } = await params;
  const d = DOCS[doc];
  if (!d) notFound();
  return (
    <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-bold">{d.title}</h1>
      <p className="mt-2 text-sm text-ink-3">Version {site.consentVersion}</p>
      <div className="mt-6"><Alert tone="warn" title="Template">This page is a starting template and must be reviewed by a qualified lawyer before the site takes real payments.</Alert></div>
      <div className="mt-10 space-y-8">
        {d.sections.map(([h, t]) => (
          <section key={h}><h2 className="text-xl font-bold">{h}</h2><p className="mt-2 leading-relaxed text-ink-2">{t}</p></section>
        ))}
      </div>
    </article>
  );
}
