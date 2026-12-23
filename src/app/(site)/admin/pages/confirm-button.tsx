"use client";
import type { ReactNode } from "react";
import { Button } from "@/components/ui";

/** A form button that asks first. */
export function ConfirmButton({ ask, children }: { ask: string; children: ReactNode }) {
  return <Button variant="ghost" size="sm" className="text-bad" onClick={(e) => { if (!confirm(ask)) e.preventDefault(); }}>{children}</Button>;
}
