// /crew: live map of the build crew. Dev only: answers 404 in production.
// The page itself is static; the live data comes from CrewView polling /api/crew in the browser.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CrewView from "./CrewView";

export const metadata: Metadata = { title: "Build crew · Open Kitchen" };

export default function CrewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CrewView />;
}
