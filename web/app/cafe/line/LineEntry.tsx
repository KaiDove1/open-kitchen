"use client";

import dynamic from "next/dynamic";

const LineView = dynamic(() => import("./LineView"), { ssr: false });

export default function LineEntry() {
  return <LineView />;
}
