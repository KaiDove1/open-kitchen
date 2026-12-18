import { notFound } from "next/navigation";
import LineEntry from "./LineEntry";

export default function LinePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main style={{ height: "100vh" }}>
      <LineEntry />
    </main>
  );
}
