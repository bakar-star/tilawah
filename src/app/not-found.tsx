import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";

export default function NotFound() {
  return (
    <div className="max-w-md mx-auto px-6 py-28 text-center space-y-4">
      <BrandMark className="w-12 h-12 mx-auto" />
      <h1 className="font-serif text-3xl font-semibold text-ink">
        Page not found
      </h1>
      <p className="text-sm text-ink-muted leading-relaxed">
        This page or shared thread may be private or no longer available.
      </p>
      <div className="flex items-center justify-center gap-3 pt-2">
        <Link
          href="/"
          className="px-4 py-2 rounded-full bg-accent text-accent-ink text-xs font-semibold hover:bg-accent-hover transition-colors"
        >
          Return Home
        </Link>
        <Link
          href="/reader"
          className="px-4 py-2 rounded-full border border-line bg-surface text-xs font-medium text-ink hover:bg-wash transition-colors"
        >
          Open Reader
        </Link>
      </div>
    </div>
  );
}
