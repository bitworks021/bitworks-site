import type { Metadata } from "next";
import { Download } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { formatDate } from "@/lib/academic-year";
import { Card, PageTitle, buttonClass } from "@/components/ui";
import { ProfileForm, PasswordForm, DeletionForm } from "./forms";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const v = await requireViewer("/account");
  const s = v.student;
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <PageTitle eyebrow="Account" title="Account & privacy">Signed in as <strong>{v.email}</strong>{s && <> · Student <strong>{s.first_name} {s.last_name}</strong>, Class {s.grade}</>}</PageTitle>
      <div className="space-y-6">
        {s && (
          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-bold">Student & family details</h2>
            <p className="mt-1 text-sm text-ink-2">Name, date of birth ({formatDate(s.date_of_birth)}) and class can only be changed by our team. Contact support if they are wrong.</p>
            <ProfileForm student={s} />
          </Card>
        )}
        <Card className="p-6 sm:p-8">
          <h2 className="text-lg font-bold">Change password</h2>
          <PasswordForm />
        </Card>
        <Card className="p-6 sm:p-8">
          <h2 className="text-lg font-bold">Your data</h2>
          <p className="mt-1 text-sm text-ink-2">
            Download everything we store about this account (profile, payments, progress, saved lab work) as a file.
            {s && <> Parental consent recorded on {formatDate(s.consent_at.slice(0, 10))}.</>}
          </p>
          <a href="/api/account/export" className={buttonClass("secondary", "md", "mt-4")}><Download className="size-4" /> Download my data</a>
          <DeletionForm />
        </Card>
      </div>
    </div>
  );
}
