// /cafe/room/concepts: four room concepts side by side. Dev only: answers 404 in production (like /crew).
import { notFound } from "next/navigation";
import ConceptGrid from "./ConceptGrid";

export default function ConceptsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ConceptGrid />;
}
