import type { Metadata } from "next";
import { getAllSurahs } from "@/lib/queries";
import { ListenHubClient } from "@/components/ListenHubClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Listen & Reciters" };

export default async function ListenPage() {
  const surahs = await getAllSurahs();
  return <ListenHubClient surahs={surahs} />;
}
