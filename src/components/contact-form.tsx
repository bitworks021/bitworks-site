"use client";
import { useRef, useState, type FormEvent } from "react";
import { site } from "@/lib/config";
import { Alert, Field } from "@/components/ui";

const TOPICS = ["AI classes", "Robotics classes", "Classes for my school", "Payments or my account", "Something else"];
const CLASSES = ["Class 3", "Class 4", "Class 5", "Class 6", "Class 7", "Class 8", "Another class"];

type Errors = { name?: string; email?: string; phone?: string; message?: string };

function check(d: FormData): Errors {
  const text = (k: string) => String(d.get(k) ?? "").trim();
  const e: Errors = {};
  if (!text("name")) e.name = "Enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text("email"))) e.email = "Enter an email address we can reply to, like name@example.com.";
  const digits = text("phone").replace(/\D/g, "").length;
  if (text("phone") && (digits < 10 || digits > 15)) e.phone = "Enter the full phone number, or leave it empty.";
  if (!text("message")) e.message = "Write your question or message.";
  return e;
}

/**
 * Netlify receives the message and emails it to the school: Netlify > Project > Forms.
 * Field names are also listed in public/__forms.html; change both together.
 */
export function ContactForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const form = useRef<HTMLFormElement>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const data = new FormData(e.currentTarget);
    const found = check(data);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setState("sending");
    try {
      const body = new URLSearchParams([...data].map(([k, v]) => [k, String(v)]));
      const res = await fetch("/__forms.html", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
      if (!res.ok) throw new Error(String(res.status));
      setState("sent");
    } catch {
      setState("failed");
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="card p-6 sm:p-8">
        <h2 className="text-2xl font-bold">Your message is sent</h2>
        <p className="mt-2 text-ink-2">Thank you for writing to us. We&apos;ll reply to the email address you gave.</p>
        <button type="button" onClick={() => setState("idle")} className="mt-5 font-semibold text-brand underline underline-offset-4">Send another message</button>
      </div>
    );
  }

  const field = (name: keyof Errors) => ({
    id: name, name, className: "input", "aria-invalid": Boolean(errors[name]), "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  return (
    <form ref={form} name="contact" method="post" action="/__forms.html" onSubmit={submit} noValidate className="card grid gap-5 p-6 sm:grid-cols-2 sm:p-8">
      <input type="hidden" name="form-name" value="contact" />
      <input type="hidden" name="subject" value="New message from the BITworks website" />
      <p hidden><label>Leave this empty <input name="bot-field" tabIndex={-1} autoComplete="off" /></label></p>
      <Field label="Your name" name="name" required error={errors.name}><input {...field("name")} required maxLength={100} autoComplete="name" /></Field>
      <Field label="Email" name="email" required error={errors.email}><input {...field("email")} type="email" required maxLength={200} autoComplete="email" /></Field>
      <Field label="Phone or WhatsApp" name="phone" error={errors.phone}><input {...field("phone")} type="tel" maxLength={20} autoComplete="tel" /></Field>
      <Field label="Child's class" name="class">
        <select id="class" name="class" className="input" defaultValue=""><option value="">Choose a class</option>{CLASSES.map((c) => <option key={c}>{c}</option>)}</select>
      </Field>
      <Field label="What is it about?" name="topic" hideOptional className="sm:col-span-2">
        <select id="topic" name="topic" className="input">{TOPICS.map((t) => <option key={t}>{t}</option>)}</select>
      </Field>
      <Field label="Message" name="message" required error={errors.message} className="sm:col-span-2"><textarea {...field("message")} required rows={5} maxLength={3000} /></Field>
      {state === "failed" && (
        <div className="sm:col-span-2"><Alert tone="bad" title="Your message was not sent">Please try again, or email us at <a className="font-semibold underline" href={`mailto:${site.supportEmail}`}>{site.supportEmail}</a>. What you typed is still here.</Alert></div>
      )}
      <div className="sm:col-span-2">
        <button disabled={state === "sending"} className="rounded-full bg-brand px-7 py-3.5 font-bold text-white transition hover:bg-ink disabled:opacity-60">{state === "sending" ? "Sending…" : "Send message"}</button>
        <p className="mt-4 text-sm text-ink-3">For parents, teachers and schools. If you are a student, please ask a parent to write. We use these details only to answer you.</p>
      </div>
    </form>
  );
}
