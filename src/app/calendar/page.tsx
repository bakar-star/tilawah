import type { Metadata } from "next";
import { CalendarClient } from "@/components/CalendarClient";

export const metadata: Metadata = { title: "Islamic calendar" };

export default function CalendarPage() {
  return <CalendarClient />;
}
