import { notFound } from "next/navigation";
import MinimalGrid from "./MinimalGrid";

export default function MinimalStylesPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <MinimalGrid />;
}
