"use client";
import { Button } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const notConfigured = /Missing environment variable/.test(error.message);
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-4 text-center">
      <div className="max-w-md">
        <h1 className="text-3xl font-bold">{notConfigured ? "Setup needed" : "Something went wrong"}</h1>
        <p className="mt-3 text-ink-2">
          {notConfigured
            ? "The website is not connected to its database or payment service yet. Follow the setup steps in website/README.md."
            : "Please try again. If it keeps happening, contact support and mention this code:"}
        </p>
        {!notConfigured && error.digest && <p className="mt-2 font-mono text-sm text-ink-3">{error.digest}</p>}
        <Button className="mt-8" onClick={reset}>Try again</Button>
      </div>
    </main>
  );
}
