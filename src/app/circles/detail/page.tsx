"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CircleDetailClient } from "@/components/CircleDetailClient";
import { PageLoading } from "@/components/PageStatus";

function CircleDetailLoader() {
  const sp = useSearchParams();
  const id = sp.get("id") ?? "";
  if (!id) {
    return (
      <div className="mx-auto max-w-xl px-4 py-28 text-center text-sm text-ink-muted" role="status">
        No circle was specified. Open a circle from your circles list.
      </div>
    );
  }
  return <CircleDetailClient key={id} circleId={id} />;
}

export default function CircleDetailPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading this circle…" />}>
      <CircleDetailLoader />
    </Suspense>
  );
}
