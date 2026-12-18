"use client";

export function PageLoading({ label = "Loading…" }: { label?: string }) {
  return <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6" role="status"><p className="mb-6 text-sm font-medium text-ink-muted">{label}</p><div className="space-y-4 motion-safe:animate-pulse" aria-hidden="true"><div className="h-8 w-48 rounded-lg bg-wash" /><div className="h-36 rounded-3xl bg-wash" /><div className="grid gap-3 sm:grid-cols-3"><div className="h-24 rounded-2xl bg-wash" /><div className="h-24 rounded-2xl bg-wash" /><div className="h-24 rounded-2xl bg-wash" /></div></div></div>;
}

export function PageError({ subject = "this page" }: { subject?: string }) {
  return <div className="mx-auto max-w-lg px-5 py-24 text-center" role="alert"><h1 className="font-serif text-2xl font-semibold text-ink">Couldn’t open {subject}</h1><p className="mt-3 text-sm leading-6 text-ink-muted">Check your connection. If you’re offline, only previously viewed or downloaded content may be available.</p><button type="button" onClick={() => window.location.reload()} className="mt-5 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Try again</button></div>;
}
