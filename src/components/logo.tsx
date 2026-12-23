export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#1740e0" />
      {/* an "eye" made of a lens and a pixel pupil: AI that sees */}
      <path d="M5 16c3-5 7-7.5 11-7.5S24 11 27 16c-3 5-7 7.5-11 7.5S8 21 5 16Z" fill="none" stroke="#fff" strokeWidth="2.2" />
      <rect x="12.5" y="12.5" width="7" height="7" rx="1.6" fill="#fff" />
      <rect x="15" y="15" width="2" height="2" fill="#1740e0" />
    </svg>
  );
}
