// /ops/scoreboard: counts over real missions. Dev only: answers 404 in production.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Scoreboard from "./Scoreboard";

export const metadata: Metadata = { title: "Scoreboard · Open Kitchen" };

export default function ScoreboardPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Scoreboard />;
}
