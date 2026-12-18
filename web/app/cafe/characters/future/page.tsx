import { notFound } from "next/navigation";
import FutureGrid from "./FutureGrid";

export default function FutureStylesPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <FutureGrid />;
}
