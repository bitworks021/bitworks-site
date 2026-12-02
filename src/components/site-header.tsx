import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { site } from "@/lib/config";
import { buttonClass } from "@/components/ui";
import { MobileMenu } from "@/components/mobile-menu";
import { Logo } from "@/components/logo";
import { signOut } from "@/app/(auth)/actions";

export async function SiteHeader() {
  const viewer = await getViewer();
  const links = viewer
    ? [
        { href: "/dashboard", label: "Dashboard" },
        ...(viewer.student
          ? [viewer.activeGrades.length > 1
            ? { href: "/dashboard", label: "My classes" }
            : { href: `/learn/${viewer.activeGrades[0] ?? viewer.student.grade}`, label: "My class" }]
          : []),
        ...(viewer.role === "teacher" ? [{ href: "/teacher", label: "Teacher" }] : []),
        { href: "/courses", label: "Courses" },
        ...(viewer.role === "admin" ? [{ href: "/admin", label: "Admin" }] : []),
        { href: "/account", label: "Account" },
      ]
    : [
        { href: "/courses", label: "Courses" },
      ];

  return (
    <header className="glass sticky top-0 z-50 border-b border-line/70">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 font-display text-lg font-bold" aria-label={`${site.name} home`}>
          <Logo /> <span className="hidden sm:inline">{site.name}</span>
        </Link>
        <ul className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="rounded-xl px-3 py-2 text-sm font-medium text-ink-2 transition hover:bg-sunk hover:text-ink">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-2">
          {viewer ? (
            <form action={signOut} className="hidden md:block">
              <button className={buttonClass("ghost", "sm")}>Sign out</button>
            </form>
          ) : (
            <>
              <Link href="/login" className={buttonClass("ghost", "sm", "hidden md:inline-flex")}>Sign in</Link>
              <Link href="/register" className={buttonClass("primary", "sm")}>Enrol now</Link>
            </>
          )}
          <MobileMenu links={links} signedIn={Boolean(viewer)} />
        </div>
      </nav>
    </header>
  );
}
