import type { Metadata } from "next";
import { getRootsList } from "@/lib/queries";
import { RootsExplorerClient } from "@/components/RootsExplorerClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Quranic Roots Explorer" };

export default async function RootsPage() {
  const { roots, total } = await getRootsList("", 60, 0);
  return <RootsExplorerClient initialRoots={roots} initialTotal={total} />;
}
