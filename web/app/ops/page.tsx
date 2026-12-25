// /ops: mission list and new-mission form. Dev only: answers 404 in production.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import OpsList from "./OpsList";

export const metadata: Metadata = { title: "Mission control · Open Kitchen" };

export default function OpsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <OpsList />;
}
