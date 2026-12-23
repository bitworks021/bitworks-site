import type { Metadata, Viewport } from "next";
import { Baloo_2, JetBrains_Mono, Mukta } from "next/font/google";
import "./globals.css";
import { indexable, site, siteUrl } from "@/lib/config";

const display = Baloo_2({ variable: "--font-display", subsets: ["latin"], weight: ["600", "700", "800"] });
const body = Mukta({ variable: "--font-body", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["400", "600"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `AI labs and robotics classes for school children · ${site.short}`, template: `%s · ${site.name}` },
  description: "BITworks teaches AI and robotics to school children in Classes 3 to 8. Hands-on AI labs, Python, ESP32 robots and sensors, in person, live online or recorded.",
  applicationName: site.name,
  alternates: { canonical: "./" },              // each page names its own address, so copies on other addresses do not compete with it
  openGraph: { siteName: site.name, type: "website", locale: "en_IN", url: "./" },
  twitter: { card: "summary_large_image" },
  // The code Google Search Console gives you to prove the site is yours (see README).
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined },
  ...(!indexable && { robots: { index: false } }),
};

export const viewport: Viewport = {
  themeColor: "#ffc629",
};

// Marks that JavaScript runs, before the first paint (scroll reveals use it).
const jsScript = `document.documentElement.classList.add('js')`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: jsScript }} />
      </head>
      <body className="min-h-dvh flex flex-col antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2 focus:text-white">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
