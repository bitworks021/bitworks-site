import type { Metadata } from "next";
import { Mail, Phone, Clock } from "lucide-react";
import { site } from "@/lib/config";

export const metadata: Metadata = { title: "Contact us" };

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-bold">Contact us</h1>
      <p className="mt-3 text-ink-2">Questions about classes, payments or your child&apos;s data? We&apos;re happy to help.</p>
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        <a href={`mailto:${site.supportEmail}`} className="card p-5 transition hover:shadow-soft"><Mail className="size-5 text-brand" /><p className="mt-3 font-semibold">Email</p><p className="text-sm text-ink-2">{site.supportEmail}</p></a>
        <a href={`tel:${site.supportPhone.replace(/\s/g, "")}`} className="card p-5 transition hover:shadow-soft"><Phone className="size-5 text-brand" /><p className="mt-3 font-semibold">Phone / WhatsApp</p><p className="text-sm text-ink-2">{site.supportPhone}</p></a>
        <div className="card p-5"><Clock className="size-5 text-brand" /><p className="mt-3 font-semibold">Hours</p><p className="text-sm text-ink-2">Mon–Sat, 9:30–6:30 IST</p></div>
      </div>
      <p className="mt-8 text-sm text-ink-3">Grievance officer (DPDP Act): {site.supportEmail}</p>
    </div>
  );
}
