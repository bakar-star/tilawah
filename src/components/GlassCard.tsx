import type { ComponentPropsWithoutRef } from "react";

/** A theme-aware frosted panel with an opaque fallback. */
export function GlassCard({ className = "", ...props }: ComponentPropsWithoutRef<"section">) {
  return <section className={`glass-card ${className}`} {...props} />;
}
