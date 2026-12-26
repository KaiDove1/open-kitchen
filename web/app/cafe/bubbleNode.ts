import type { CSSProperties } from "react";
import type * as THREE from "three";
import { BUBBLE_ATTR, BUBBLE_EDGE, BUBBLE_MAX_WIDTH, placeCafeBubble, type BubbleSize } from "@/lib/cafe/bubblePlace";

export const bubbleBoxStyle: CSSProperties = {
  position: "absolute", top: 0, left: 0, pointerEvents: "none", opacity: 0, boxSizing: "border-box",
  width: "max-content", maxWidth: `min(${BUBBLE_MAX_WIDTH}px, calc(100% - ${2 * BUBBLE_EDGE}px))`,
  whiteSpace: "normal", overflowWrap: "anywhere",
};

function toPixels(projected: THREE.Vector3, canvas: BubbleSize) {
  return { x: ((projected.x + 1) / 2) * canvas.width, y: ((1 - projected.y) / 2) * canvas.height };
}

export function hideBubbleNode(node: HTMLElement) {
  node.style.opacity = "0";
}

export function showBubbleNode(node: HTMLElement, head: THREE.Vector3, feet: THREE.Vector3, canvas: BubbleSize, preferBelow: boolean) {
  const { left, top, below } = placeCafeBubble({
    head: toPixels(head, canvas),
    feet: toPixels(feet, canvas),
    bubble: { width: node.offsetWidth, height: node.offsetHeight },
    canvas,
    preferBelow,
  });
  node.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
  node.style.opacity = "1";
  const side = below ? "below" : "above";
  if (node.getAttribute(BUBBLE_ATTR) !== side) node.setAttribute(BUBBLE_ATTR, side);
}
