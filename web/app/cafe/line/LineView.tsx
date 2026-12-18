"use client";

import { useState, type CSSProperties } from "react";
import { LINE_STYLE, type LineMode } from "@/lib/cafe/lineStyle";

import LineCanvas from "./LineCanvas";

const readQuery = () => new URLSearchParams(window.location.search);

export default function LineView() {
  const [mode, setMode] = useState<LineMode>(() => (readQuery().get("mode") === "night" ? "night" : "day"));
  const [speed] = useState(() => {
    const s = Number(readQuery().get("speed"));
    return s > 0 ? s : 1;
  });

  const toggle = () => setMode((m) => (m === "day" ? "night" : "day"));
  const day = mode === "day";
  const ink = day ? LINE_STYLE.day.labelColour : LINE_STYLE.night.labelColour;
  const font = day ? LINE_STYLE.day.fontFamily : LINE_STYLE.night.fontFamily;

  const chip: CSSProperties = {
    position: "absolute", fontFamily: font, fontSize: 12, color: ink, pointerEvents: "none",
  };

  return (
    <div style={{ position: "relative", height: "100%" }}>
      <LineCanvas mode={mode} onToggle={toggle} speed={speed} />
      <button
        type="button"
        onClick={toggle}
        aria-pressed={!day}
        style={{
          position: "absolute", top: 12, right: 12, padding: "6px 14px", fontFamily: font, fontSize: 12,
          color: ink, background: "transparent", border: `1px solid ${day ? LINE_STYLE.day.leaderColour : LINE_STYLE.night.leaderColour}`,
          borderRadius: 6, cursor: "pointer",
        }}
      >
        {day ? "Night" : "Day"}
      </button>
      <div style={{ ...chip, top: 14, left: 14, letterSpacing: day ? 0 : "0.08em" }}>
        {day ? "Cafe · line view (prototype)" : "cafe / line / night"}
      </div>
      <div id="line-stats" style={{ ...chip, left: 14, bottom: 12, fontSize: 11, opacity: 0.7 }} />
    </div>
  );
}
