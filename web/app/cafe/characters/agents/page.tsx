import { notFound } from "next/navigation";
import AgentGrid from "./AgentGrid";

export default function AgentStylesPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AgentGrid />;
}
