"use client";

import dynamic from "next/dynamic";

// Load the 3D canvas only in the browser (ssr: false), so three.js is never
// downloaded by pages that don't show the cafe.
const CafeCanvas = dynamic(() => import("./CafeCanvas"), {
  ssr: false,
  loading: () => <p style={{ padding: "2rem" }}>Loading the cafe...</p>,
});

export default function CafeView() {
  return <CafeCanvas />;
}
