import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
// React uses eval() in development only (to rebuild error call stacks). Production never allows it.
const devEval = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";

// Security headers for the website pages. The class labs under /run/* get their
// own headers from the route handler (they need camera, WebAssembly and CDNs).
const siteCsp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${devEval} https://checkout.razorpay.com https://cdn.jsdelivr.net`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseUrl} https://api.razorpay.com https://lumberjack.razorpay.com https://cdn.jsdelivr.net https://storage.googleapis.com https://api.postalpincode.in`,
  "frame-src https://www.youtube-nocookie.com https://api.razorpay.com https://checkout.razorpay.com",
  "media-src 'self' blob: mediastream:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

// Preview mode (see `preview` in src/lib/config.ts): everything that needs an account or a payment is closed.
const previewClosed = [
  "/api/:path*", "/auth/:path*", "/register", "/login", "/forgot-password", "/reset-password", "/legal/:path*", "/courses/:slug/checkout",
  "/dashboard", "/account", "/teacher", "/learn/:path*", "/checkout/:path*", "/receipts/:path*", "/admin/:path*", "/run/:path*", "/preview/:path*",
];

const nextConfig: NextConfig = {
  // Every page here depends on who is signed in, so we use plain dynamic rendering.
  cacheComponents: false,
  poweredByHeader: false,
  // The lab files are read from disk by /run/[grade]/[...path] at request time.
  outputFileTracingIncludes: {
    "/run/[grade]/[...path]": ["./lab-content/**/*"],
    "/learn/[grade]": ["./lab-content/curriculum.json"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    if (process.env.NEXT_PUBLIC_SITE_PREVIEW !== "1") return [];
    return previewClosed.map((source) => ({ source, destination: "/opening-soon", permanent: false }));
  },
  async headers() {
    return [
      {
        source: "/((?!run/).*)",
        headers: [
          { key: "Content-Security-Policy", value: siteCsp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(self \"https://checkout.razorpay.com\")" },
        ],
      },
    ];
  },
};

export default nextConfig;
