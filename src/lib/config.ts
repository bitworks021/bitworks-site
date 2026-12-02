export const site = {
  name: "BITworks AI Lab",
  short: "BITworks",
  tagline: "Kids learn AI by building it.",
  supportEmail: "support@example.com",       // TODO: replace with your real support email
  supportPhone: "+91 00000 00000",            // TODO: replace
  legalEntity: "BITworks (replace with your registered business name)",
  consentVersion: "2026-11",
};

export type Grade = 4 | 5 | 6 | 7 | 8;
export const GRADES: Grade[] = [4, 5, 6, 7, 8];
export const isGrade = (n: unknown): n is Grade => GRADES.includes(Number(n) as Grade);

/** Look & feel and short copy for each class (prices live in the database). */
export const classMeta: Record<Grade, {
  color: string; soft: string; emoji: string; age: string; skills: string[]; lab: string; mode: string;
}> = {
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
