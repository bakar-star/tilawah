import type { ComponentPropsWithoutRef } from "react";

/** Purely decorative: never blocks reading or pointer interaction. */
export function LiquidBubble({ className = "", ...props }: ComponentPropsWithoutRef<"span">) {
  return <span {...props} aria-hidden="true" className={`liquid-bubble ${className}`} />;
}
