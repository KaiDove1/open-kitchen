import Link from "next/link";

// Home page. The ops view (step 4) will live here; for now it just links to the cafe view.
export default function Home() {
  return (
    <main style={{ padding: "3rem", fontFamily: "var(--font-geist-sans)" }}>
      <h1>Open Kitchen</h1>
      <p>Ops view comes in step 4.</p>
      <p>
        <Link href="/cafe">Open the cafe view</Link>
      </p>
      <p>
        <Link href="/demo">Watch the demo replay</Link>
      </p>
    </main>
  );
}
