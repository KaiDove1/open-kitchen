"use client";

import { useMemo, type ReactNode } from "react";
import { Blocks } from "./Blocks";
import { buildCoffeeShop } from "./coffeeShop";

// The whole cafe room: a coffee shop. Positions come from web/lib/cafe/layout.ts.
// Mount it once inside <StyleProvider style={pixel}> in the cafe canvas. The room is always plain pixel:
// only the characters go blueprint. Agents are not part of the room.
// `floor` replaces the default flat floor (e.g. cafe-3d passes its <InstancedFloor />).
// The room is one list of blocks drawn with a few instanced meshes (see Blocks.tsx): about 6 draw calls in all.
export function CafeRoom({ floor }: { floor?: ReactNode }) {
  const ownFloor = floor === undefined;
  const blocks = useMemo(() => buildCoffeeShop({ withFloor: ownFloor }), [ownFloor]);
  return (
    <group>
      {floor}
      <Blocks blocks={blocks} />
    </group>
  );
}

export default CafeRoom;
