"use client";

import { useMemo, type CSSProperties } from "react";
import { ConceptCanvas } from "./ConceptCanvas";
import { coffeeShop } from "./concept";
import { openKitchen } from "./openKitchen";
import { cleanLab } from "./cleanLab";
import { dollhouse } from "./dollhouse";

// Four canvases in a 2x2 grid; the labels are plain HTML so the text stays crisp.
export default function ConceptGrid() {
  const concepts = useMemo(() => [coffeeShop(), openKitchen(), cleanLab(), dollhouse()], []);
  return (
    <main style={page}>
      <h1 style={title}>Cafe room concepts (dev only)</h1>
      <div style={grid}>
        {concepts.map((c) => (
          <section key={c.id} style={cell}>
            <div style={canvasBox}><ConceptCanvas concept={c} /></div>
            <h2 style={name}>{c.name}</h2>
            <p style={note}>{c.note}</p>
          </section>
        ))}
      </div>
    </main>
  );
}

const page: CSSProperties = { minHeight: "100vh", background: "#1b1320", color: "#f2e3c6", padding: 16, fontFamily: "var(--font-geist-sans), sans-serif" };
const title: CSSProperties = { fontSize: 18, margin: "0 0 12px" };
const grid: CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 };
const cell: CSSProperties = { display: "flex", flexDirection: "column", gap: 4 };
const canvasBox: CSSProperties = { height: "38vh", minHeight: 260, border: "1px solid #4a3a4d", background: "#000" };
const name: CSSProperties = { fontSize: 15, margin: "6px 0 0" };
const note: CSSProperties = { fontSize: 13, margin: 0, opacity: 0.8 };
