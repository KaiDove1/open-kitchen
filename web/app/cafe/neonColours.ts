import * as THREE from "three";
import { CAFE_BUILDING_IDS, type CafeBuildingId } from "@/lib/contracts/cafe";
import { neonColour } from "@/lib/cafe/plugGlow";

export const NEON_COLOURS = Object.fromEntries(
  CAFE_BUILDING_IDS.map((id) => [id, new THREE.Color(neonColour(id))]),
) as Record<CafeBuildingId, THREE.Color>;
