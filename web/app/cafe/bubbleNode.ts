import type { CSSProperties } from "react";
import type * as THREE from "three";
import { BUBBLE_ATTR, BUBBLE_EDGE, BUBBLE_MAX_WIDTH, placeCafeBubble, type BubbleSize, type BubbleSpeaker } from "@/lib/cafe/bubblePlace";
import { bubbleKeepClear } from "./bubbleKeepClear";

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

export function showBubbleNode(node: HTMLElement, head: THREE.Vector3, feet: THREE.Vector3, canvas: BubbleSize, camera: THREE.Camera, { preferBelow, keepWallMapClear }: BubbleSpeaker) {
  const headAt = toPixels(head, canvas);
  const feetAt = toPixels(feet, canvas);
  const { left, top, below } = placeCafeBubble({
    head: headAt,
    feet: feetAt,
    bubble: { width: node.offsetWidth, height: node.offsetHeight },
    canvas,
    preferBelow,
    avoid: bubbleKeepClear(node, headAt, feetAt, camera, canvas, keepWallMapClear),
  });
  node.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
  node.style.opacity = "1";
  const side = below ? "below" : "above";
  if (node.getAttribute(BUBBLE_ATTR) !== side) node.setAttribute(BUBBLE_ATTR, side);
}
