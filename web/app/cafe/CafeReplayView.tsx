"use client";

import { memo } from "react";
import dynamic from "next/dynamic";
import type { CafeReplayProps } from "@/lib/contracts/cafe";
import { MissionBoardAlt } from "./MissionBoardAlt";

const loading = () => <p style={{ padding: "2rem" }}>Loading the cafe...</p>;

const CafePixel = dynamic(() => import("./CafeReplay"), { ssr: false, loading });
const CafeLine = dynamic(() => import("./line/LineReplay"), { ssr: false, loading });

function CafeReplayChooser(props: CafeReplayProps) {
  return (
    <>
      {props.art === "line" ? <CafeLine key="line" {...props} /> : <CafePixel key="pixel" {...props} />}
      <MissionBoardAlt board={props.frame.board} />
    </>
  );
}

const CafeReplayView = memo(CafeReplayChooser);
export default CafeReplayView;
