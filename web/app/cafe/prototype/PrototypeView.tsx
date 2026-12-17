"use client";

import dynamic from "next/dynamic";

// three.js only runs in the browser, so the canvas is loaded client-side (ssr: false).
const PrototypeCanvas = dynamic(() => import("./PrototypeCanvas"), {
  ssr: false,
  loading: () => <p style={{ padding: "2rem", color: "#f2e3c6" }}>Loading the cafe corner...</p>,
});

export default function PrototypeView() {
  return <PrototypeCanvas />;
}
