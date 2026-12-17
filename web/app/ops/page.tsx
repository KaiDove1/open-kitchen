// /ops: mission list and new-mission form. Dev only: answers 404 in production.
import { notFound } from "next/navigation";
import OpsList from "./OpsList";

export default function OpsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <OpsList />;
}
