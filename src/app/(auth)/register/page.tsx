import type { Metadata } from "next";
import Link from "next/link";
import { RegisterWizard } from "./wizard";

export const metadata: Metadata = { title: "Register a student" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const sp = await searchParams;
  const grade = typeof sp.class === "string" && ["4", "5", "6", "7", "8"].includes(sp.class) ? sp.class : "";
  // Where to go after the email is confirmed (e.g. the checkout of the course the parent picked).
  const next = typeof sp.next === "string" && /^\/courses\/[a-z0-9-]{1,60}\/checkout$/.test(sp.next) ? sp.next : "";
  return (
    <div className="mx-auto w-full max-w-xl">
      <h1 className="text-3xl font-bold">Register a student</h1>
      <p className="mt-2 text-ink-2">
        Takes about 3 minutes. A <strong>parent or guardian</strong> should fill this in. Already registered?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-semibold text-brand hover:underline">Sign in</Link>
      </p>
      <RegisterWizard initialGrade={grade} next={next} />
    </div>
  );
}
