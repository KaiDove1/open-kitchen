// /ops/[id]/replay: replay a mission from the stored event log. Dev only: answers 404 in production.
import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ReplayView from "./ReplayView";

export const metadata: Metadata = { title: "Mission replay · Open Kitchen" };

export default function ReplayPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense fallback={<p>Loading replay...</p>}>
      <ReplayView />
    </Suspense>
  );
}
