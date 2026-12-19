"use client";
import { Suspense } from "react";
import { CircleJoinClient } from "@/components/CircleJoinClient";
import { PageLoading } from "@/components/PageStatus";

export default function CircleJoinPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading your invitation…" />}>
      <CircleJoinClient />
    </Suspense>
  );
}
