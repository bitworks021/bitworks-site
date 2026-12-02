import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";
import { Alert } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/dashboard";
  return (
    <div className="mx-auto w-full max-w-sm">
      <h1 className="text-3xl font-bold">Welcome back 👋</h1>
      <p className="mt-2 text-ink-2">Sign in to continue to your class.</p>
      {sp.link === "expired" && <div className="mt-6"><Alert tone="warn" title="That link has expired">Sign in below, or request a new password reset link.</Alert></div>}
      <LoginForm next={next} />
      <p className="mt-8 text-center text-sm text-ink-2">
        New here? <Link href="/register" className="font-semibold text-brand hover:underline">Register a student</Link>
      </p>
    </div>
  );
}
