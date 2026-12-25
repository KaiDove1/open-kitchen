// /ops/[id]: one mission with its live feed and leads. Dev only: answers 404 in production.
// The id is read in the client component with useParams(), so the view sits inside <Suspense>
// (Next needs that for client-side navigation with cacheComponents on).
import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MissionView from "./MissionView";

export const metadata: Metadata = { title: "Mission · Open Kitchen" };

export default function MissionPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense fallback={<p>Loading mission...</p>}>
      <MissionView />
    </Suspense>
  );
}
