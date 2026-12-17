import { notFound } from "next/navigation";
import CharacterGrid from "./CharacterGrid";

export default function CharacterConceptsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CharacterGrid />;
}
