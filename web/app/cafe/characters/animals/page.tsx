import { notFound } from "next/navigation";
import AnimalGrid from "./AnimalGrid";

export default function AnimalStylesPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AnimalGrid />;
}
