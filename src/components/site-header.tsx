import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { OPENING_SOON, preview, site } from "@/lib/config";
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
        { href: "/#ai", label: "AI classes" },
        { href: "/#robotics", label: "Robotics" },
        { href: "/#parents", label: "For parents" },
        { href: "/courses", label: "Courses" },
        { href: "/about", label: "About" },
        { href: "/contact", label: "Contact" },
      ];

  return (
    <header className="sticky top-0 z-50 bg-sun">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 font-display text-lg font-bold" aria-label={`${site.name} home`}>
          <Logo /> <span className="hidden sm:inline">{site.name}</span>
        </Link>
        <ul className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="rounded-xl px-3 py-2 font-semibold transition hover:bg-ink hover:text-white">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-2">
          {viewer ? (
            <form action={signOut} className="hidden lg:block">
              <button className={buttonClass("ghost", "sm", "text-ink")}>Sign out</button>
            </form>
          ) : preview ? (
            <Link href={OPENING_SOON.href} className="inline-flex h-11 items-center rounded-full bg-ink px-5 font-bold text-white transition hover:bg-brand">{OPENING_SOON.label}</Link>
          ) : (
            <>
              <Link href="/login" className={buttonClass("ghost", "sm", "hidden text-ink lg:inline-flex")}>Sign in</Link>
              <Link href="/register" className="inline-flex h-11 items-center rounded-full bg-ink px-5 font-bold text-white transition hover:bg-brand">Register</Link>
            </>
          )}
          <MobileMenu links={links} signedIn={Boolean(viewer)} />
        </div>
      </nav>
    </header>
  );
}
