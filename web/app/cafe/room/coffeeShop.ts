import {
  BISTRO_TABLES, BOOTH_TABLE_Z, BOOTHS, COMMUNAL, DESKS, DOOR_TABLE, FLOOR, LAMPS, PLANTS,
} from "@/lib/cafe/layout";
import { Pen, type Block } from "./block";
import { counter } from "./counter";
import { booth, chair, laptop, pendant, plant, roundTable, shakers, smallPlant, squareTable } from "./furniture";
import { floorAndEdges, walls } from "./shell";

// The whole coffee shop as a list of blocks. Everything stands where web/lib/cafe/layout.ts says.
export function buildCoffeeShop({ withFloor }: { withFloor: boolean }): Block[] {
  const p = new Pen();
  const backZ = -FLOOR.depth / 2;

  floorAndEdges(p, withFloor);
  walls(p);
  counter(p);

  // Every agent has a laptop at their spot. Field team: white chairs. Analysis team: green-seat wooden chairs.
  for (const d of DESKS) {
    laptop(p.at(d.desk[0], 0, d.desk[2]));
    if (d.team === "field") chair(p.at(...d.seat), "chair", "woodDark");
    if (d.team === "analysis") chair(p.at(...d.seat), "seatGreen", "woodDark");
  }

  // Round bistro tables, each with a second white chair at its side, shakers and napkins.
  BISTRO_TABLES.forEach((t, i) => {
    const at = p.at(t.x, 0, t.z);
    roundTable(at);
    shakers(at.at(-0.15, 0, -0.1));
    if (i % 2 === 0) smallPlant(at.at(0.2, 0, 0.12));
    const taken = DESKS.some((d) => d.desk[0] === t.x && d.desk[2] === t.z);
    if (!taken) chair(p.at(t.x, 0, t.z - 0.62), "chair", "woodDark");
    chair(p.at(t.x + t.side * 0.62, 0, t.z, t.side > 0 ? -Math.PI / 2 : Math.PI / 2), "chair", "woodDark");
  });

  // Communal table: three tops end to end on dark pedestals, shakers, a small plant, empty green chairs.
  const { x0, x1, z, depth } = COMMUNAL;
  const third = (x1 - x0) / 3;
  for (let i = 0; i < 3; i++) p.slab(x0 + i * third + 0.01, x0 + (i + 1) * third - 0.01, 0.71, 0.77, z - depth / 2, z + depth / 2, "wood");
  for (let i = 0; i < 3; i++) {
    const cx = x0 + third * (i + 0.5);
    p.box([cx, 0.36, z], [0.08, 0.7, 0.08], "woodDark");
    p.box([cx, 0.02, z], [0.1, 0.04, 0.45], "woodDark");
    shakers(p.at(cx, 0, z - 0.1));
  }
  smallPlant(p.at(0, 0, z + 0.15));
  for (const x of COMMUNAL.frontChairsX) chair(p.at(x, 0, z + 0.75, Math.PI), "seatGreen", "woodDark");
  for (const [x, cz] of COMMUNAL.endChairs) chair(p.at(x, 0, cz, -Math.PI / 2), "seatGreen", "woodDark");

  // Booths on the brick wall, each with a wooden table and shakers.
  for (const b of BOOTHS) {
    booth(p.at(b.x, 0, backZ), b.width);
    const t = p.at(b.x, 0, BOOTH_TABLE_Z);
    squareTable(t, 1.1, 0.7);
    shakers(t.at(-0.35, 0, 0.12));
  }

  // The small table by the door, with two chairs.
  const [tx, , tz] = DOOR_TABLE.table;
  squareTable(p.at(tx, 0, tz), 0.6, 0.6);
  shakers(p.at(tx, 0, tz));
  for (const c of DOOR_TABLE.chairs) chair(p.at(...c.at, c.turn), "seatGreen", "woodDark");

  for (const pl of PLANTS) plant(p.at(...pl.at), pl.big);
  for (const l of LAMPS) pendant(p.at(...l));
  return p.list;
}
