// /ops/scoreboard: counts over real missions. Dev only: answers 404 in production.
import { notFound } from "next/navigation";
import Scoreboard from "./Scoreboard";

export default function ScoreboardPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Scoreboard />;
}
