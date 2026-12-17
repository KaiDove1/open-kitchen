"use client";

import { memo } from "react";
import dynamic from "next/dynamic";

// The cafe view of a replay (step 12, D-041). Loads the canvas only in the browser (ssr: false), so the ops view
// never downloads three.js. memo: with the same props (frame, tRef, selected, onSelect) it never re-renders.
const CafeReplay = dynamic(() => import("./CafeReplay"), {
  ssr: false,
  loading: () => <p style={{ padding: "2rem" }}>Loading the cafe...</p>,
});

const CafeReplayView = memo(CafeReplay);
export default CafeReplayView;
