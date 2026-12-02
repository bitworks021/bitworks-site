/**
 * Academic year rules (India): the year runs from 1 April to 31 March.
 * Access bought for "2026-27" lasts until 31 March 2027 plus a grace period,
 * so students can finish exams and revision.
 */
export const AY_START_MONTH = 4;   // April
export const GRACE_DAYS = 30;      // access continues until 30 April

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function academicYear(date = new Date()) {
  const y = date.getMonth() + 1 >= AY_START_MONTH ? date.getFullYear() : date.getFullYear() - 1;
  const end = new Date(y + 1, AY_START_MONTH - 1, 0);          // 31 March of the next year
  const until = new Date(end);
  until.setDate(until.getDate() + GRACE_DAYS);
  return {
    label: `${y}-${String((y + 1) % 100).padStart(2, "0")}`,   // "2026-27"
    validFrom: iso(date),
    yearEnds: iso(end),
    validUntil: iso(until),
  };
}

/**
 * The academic year a purchase made today should cover. In February and March
 * (the last weeks of a school year) families get the NEXT academic year, with
 * access starting immediately, so nobody pays for only a few weeks.
 */
export function purchaseYear(date = new Date()) {
  const m = date.getMonth() + 1;
  if (m === 2 || m === 3) {
    const next = academicYear(new Date(date.getFullYear(), AY_START_MONTH - 1, 1));
    return { ...next, validFrom: academicYear(date).validFrom };
  }
  return academicYear(date);
}

/** Access dates for an academic year label like "2026-27", starting today. */
export function validityFor(label: string, today = new Date()) {
  const y = Number(label.slice(0, 4));
  const until = new Date(y + 1, AY_START_MONTH - 1, 0);
  until.setDate(until.getDate() + GRACE_DAYS);
  return { validFrom: iso(today), validUntil: iso(until) };
}

export const formatDate = (isoDate: string) =>
  new Date(isoDate + (isoDate.length === 10 ? "T00:00:00" : "")).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** ISO timestamp `days` days ago (server-side helper). */
export const daysAgoISO = (days: number) => new Date(Date.now() - days * 864e5).toISOString();
