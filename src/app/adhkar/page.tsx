import type { Metadata } from "next";
import { AdhkarClient } from "@/components/AdhkarClient";

export const metadata: Metadata = { title: "Hisnul Muslim" };

export default function AdhkarPage() {
  return <AdhkarClient />;
}
