import Link from "next/link";
import { BarChart3, BookOpen, LayoutTemplate, Megaphone, School, ShieldAlert, Ticket, Users, Wallet, UserCog } from "lucide-react";
import { requireRole } from "@/lib/auth";

const NAV = [
  { href: "/admin", label: "Overview", icon: BarChart3 },
  { href: "/admin/students", label: "Students", icon: Users },
  { href: "/admin/schools", label: "Schools", icon: School },
  { href: "/admin/payments", label: "Payments", icon: Wallet },
  { href: "/admin/courses", label: "Courses", icon: BookOpen },
  { href: "/admin/pages", label: "Pages", icon: LayoutTemplate },
  { href: "/admin/coupons", label: "Coupons", icon: Ticket },
  { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
  { href: "/admin/staff", label: "Teachers & admins", icon: UserCog },
  { href: "/admin/requests", label: "Privacy requests", icon: ShieldAlert },
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireRole(["admin"], "/admin");
  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[220px_1fr]">
      <nav aria-label="Admin" className="lg:sticky lg:top-24 lg:h-fit">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-ink-3">Admin</p>
        <ul className="flex gap-1 overflow-x-auto lg:flex-col">
          {NAV.map((n) => (
            <li key={n.href}>
              <Link href={n.href} className="flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-2 transition hover:bg-elev hover:text-ink">
                <n.icon className="size-4" /> {n.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
