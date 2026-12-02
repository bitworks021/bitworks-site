import Link from "next/link";
import clsx from "clsx";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "soft";
type Size = "sm" | "md" | "lg";

const base = "inline-flex items-center justify-center gap-2 font-semibold rounded-2xl transition-all duration-150 select-none disabled:opacity-50 disabled:pointer-events-none active:scale-[.98]";
const variants: Record<Variant, string> = {
  primary: "bg-brand text-white shadow-[0_8px_24px_-8px_var(--brand)] hover:brightness-110 hover:-translate-y-px",
  secondary: "bg-elev text-ink border border-line-2 hover:border-brand hover:text-brand shadow-sm",
  ghost: "text-ink-2 hover:text-ink hover:bg-sunk",
  danger: "bg-bad text-white hover:brightness-110",
  soft: "bg-brand-soft text-brand hover:brightness-95",
};
const sizes: Record<Size, string> = { sm: "h-9 px-3.5 text-sm", md: "h-11 px-5 text-[15px]", lg: "h-13 px-7 text-base" };

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return clsx(base, variants[variant], sizes[size], extra);
}

export function Button({ variant = "primary", size = "md", className, ...props }: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function LinkButton({ variant = "primary", size = "md", className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={clsx("card", className)} {...props} />;
}

export function Badge({ children, color, className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span
      className={clsx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", !color && "bg-brand-soft text-brand", className)}
      style={color ? { background: `color-mix(in oklab, ${color} 16%, transparent)`, color } : undefined}
    >
      {children}
    </span>
  );
}

export function Field({ label, name, error, hint, required, hideOptional, children, className }: {
  label: string; name: string; error?: string; hint?: string; required?: boolean;
  /** Don't print "(optional)", e.g. when a group rule such as "fill in at least one" applies. */
  hideOptional?: boolean; children: ReactNode; className?: string;
}) {
  return (
    <div className={clsx("flex flex-col gap-1.5", className)}>
      <label htmlFor={name} className="text-sm font-semibold text-ink">
        {label} {required ? <span className="text-bad" aria-hidden>*</span> : hideOptional ? null : <span className="font-normal text-ink-3">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${name}-error`} role="alert" className="text-[13px] font-medium text-bad">{error}</p>
      ) : hint ? (
        <p id={`${name}-hint`} className="text-[13px] text-ink-3">{hint}</p>
      ) : null}
    </div>
  );
}

export function ProgressRing({ value, size = 64, stroke = 7, color = "var(--brand)", label }: {
  value: number; size?: number; stroke?: number; color?: string; label?: ReactNode;
}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${Math.round(v * 100)}% complete`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: "stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)" }} />
      </svg>
      <span className="absolute text-sm font-bold">{label ?? `${Math.round(v * 100)}%`}</span>
    </div>
  );
}

export function Alert({ tone = "info", title, children }: { tone?: "info" | "ok" | "warn" | "bad"; title?: string; children: ReactNode }) {
  const c = { info: "var(--brand)", ok: "var(--ok)", warn: "var(--warn)", bad: "var(--bad)" }[tone];
  return (
    <div role={tone === "bad" ? "alert" : "status"} className="rounded-2xl border px-4 py-3 text-sm"
      style={{ borderColor: `color-mix(in oklab, ${c} 35%, transparent)`, background: `color-mix(in oklab, ${c} 9%, var(--bg-elev))` }}>
      {title && <p className="mb-0.5 font-semibold" style={{ color: c }}>{title}</p>}
      <div className="text-ink-2">{children}</div>
    </div>
  );
}

export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-8">
      {eyebrow && <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-brand">{eyebrow}</p>}
      <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
      {children && <div className="mt-3 max-w-2xl text-ink-2">{children}</div>}
    </div>
  );
}
