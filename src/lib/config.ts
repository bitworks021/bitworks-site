export const site = {
  name: "BITworks AI Lab",
  short: "BITworks",
  tagline: "Build a robot. Teach it to see.",
  supportEmail: "bitworks021@gmail.com",   // same address as the licence portal
  supportPhone: "+91 79933 11126",
  address: {
    street: "First floor, Vishishta Innovators, beside Hatsun Dairy, 4/4, Arundelpet",
    city: "Guntur", state: "Andhra Pradesh", pin: "522002",
  },
  legalEntity: "BITworks",                      // TODO: your registered business name
  consentVersion: "2026-11",
};

/**
 * Preview mode (NEXT_PUBLIC_SITE_PREVIEW=1 when building): the public pages only. Registration, sign-in
 * and payment are switched off (see redirects in next.config.ts), and prices and legal drafts are not shown.
 */
export const preview = process.env.NEXT_PUBLIC_SITE_PREVIEW === "1";
/** Shown to registered families while online payment is not switched on yet (see env.paymentsOpen). */
export const PAY_LATER = "Online payment opens soon. Your account stays ready. To pay another way, contact us and we will open the course for you.";
export const OPENING_SOON = { href: "/opening-soon", label: "Registration opens soon" };

/** The public address, without a slash at the end. Set NEXT_PUBLIC_SITE_URL when building; change it there if the domain changes. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
/** Search engines may list the site only at its real https address, never a copy on a developer's computer. */
export const indexable = siteUrl.startsWith("https://");

export type Grade = 3 | 4 | 5 | 6 | 7 | 8;
export const GRADES: Grade[] = [3, 4, 5, 6, 7, 8];
export const isGrade = (n: unknown): n is Grade => GRADES.includes(Number(n) as Grade);

/** Look & feel and short copy for each class (prices live in the database). */
export const classMeta: Record<Grade, {
  color: string; soft: string; emoji: string; age: string; skills: string[]; lab: string; mode: string;
}> = {
  3: { color: "#f97316", soft: "#ffedd5", emoji: "🤖", age: "Ages 7–9", lab: "AI Starter IDE", mode: "Blocks, no typing",
       skills: ["Speech, text & chatbots", "AI pipelines", "Build with blocks"] },
  4: { color: "#f59e0b", soft: "#fef3c7", emoji: "🧩", age: "Ages 8–10", lab: "AI Vision Studio", mode: "Blocks, no typing",
       skills: ["Rules vs learning", "Teach with photos", "Why AI fails"] },
  5: { color: "#ef476f", soft: "#ffe4ea", emoji: "🐍", age: "Ages 9–11", lab: "AI Vision Code Lab", mode: "Python + camera",
       skills: ["Python foundations", "Face recognition", "Train vs test"] },
  6: { color: "#06b6d4", soft: "#cffafe", emoji: "✋", age: "Ages 10–12", lab: "AI Gesture Studio", mode: "Python + hand tracking",
       skills: ["Event-driven code", "Gesture games", "Code your own model"] },
  7: { color: "#8b5cf6", soft: "#ede9fe", emoji: "🛰️", age: "Ages 11–13", lab: "AI Vision Pro", mode: "Python + many AI models",
       skills: ["Face ID & pose", "Mini language model", "Fairness audits"] },
  8: { color: "#16a34a", soft: "#dcfce7", emoji: "🧠", age: "Ages 12–14", lab: "AI Vision Pro 8", mode: "Python: build AI from scratch",
       skills: ["Neural networks from scratch", "Precision, recall & audits", "RAG chatbots & AI safety"] },
};

export const STRANDS = {
  C: { name: "Coding", color: "#6366f1" },
  L: { name: "How AI learns", color: "#06b6d4" },
  D: { name: "Data & testing", color: "#f59e0b" },
  R: { name: "Responsible AI", color: "#10b981" },
} as const;

export const formatINR = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: paise % 100 ? 2 : 0 }).format(paise / 100);

/** How a course is taught. Admins tick one or more on the course form. */
export const DELIVERY = { in_person: "In person", live_online: "Live online", recorded: "Recorded lessons" } as const;
export type Delivery = keyof typeof DELIVERY;

type Dated = { start_date?: string | null; end_date?: string | null; delivery_modes?: Delivery[] };
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** "5 Jan 2027 to 28 Feb 2027", "Starts 5 Jan 2027", or "" when no date is set. */
export const courseDates = (c: Dated) =>
  c.start_date && c.end_date ? `${day(c.start_date)} to ${day(c.end_date)}` : c.start_date ? `Starts ${day(c.start_date)}` : c.end_date ? `Until ${day(c.end_date)}` : "";
export const deliveryText = (c: Dated) => (c.delivery_modes ?? []).map((m) => DELIVERY[m]).filter(Boolean).join(" or ");
