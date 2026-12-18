import type { RefObject } from "react";
import type { CafeHoverPoint } from "@/lib/contracts/cafe";

export type Hover = { label: RefObject<HTMLDivElement | null>; wrapper: RefObject<HTMLDivElement | null> };

export function showHoverLabel({ label, wrapper }: Hover, text: string, point: CafeHoverPoint) {
  const el = label.current;
  const box = wrapper.current?.getBoundingClientRect();
  if (!el || !box || !wrapper.current) return;
  el.textContent = text;
  el.style.transform = `translate(${point.clientX - box.left + 14}px, ${point.clientY - box.top + 14}px)`;
  el.style.display = "block";
  wrapper.current.style.cursor = "pointer";
}

export function hideHoverLabel({ label, wrapper }: Hover) {
  if (label.current) label.current.style.display = "none";
  if (wrapper.current) wrapper.current.style.cursor = "";
}
