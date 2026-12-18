import { notFound } from "next/navigation";
import AndroidGrid from "./AndroidGrid";

export default function AndroidStylesPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AndroidGrid />;
}
