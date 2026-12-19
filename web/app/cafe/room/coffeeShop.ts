import {
  BISTRO_TABLES, BOOTH_TABLE_Z, BOOTHS, CHAIR_KINDS, COMMUNAL, CUP_KINDS, DESKS, DOOR_TABLE, FLOOR, HANGING_PLANTS,
  LAMPS, LAPTOP_KINDS, PENDANT_KINDS, PLANTS, TABLE_PLANT_KINDS, variant,
} from "@/lib/cafe/layout";
import { Pen, type Block } from "./block";
import { buildBackdrop } from "./backdrop";
import { counter } from "./counter";
import { counterExtras, rug, umbrellaStand } from "./decor";
import { matchaStation } from "./matcha";
import {
  booth, chairOf, cupOf, floorPlant, hangingPlant, laptopOf, pendantBulb, pendantShade, roundTable, shakers, squareTable, tablePlant,
} from "./furniture";
import type { ColourName } from "./colours";
import { floorAndEdges, walls } from "./shell";
import { buildToolBuildings } from "./toolBuildings";

const FIELD_SEATS: ColourName[] = ["chair", "teal", "orange", "cream"];
const ANALYSIS_SEATS: ColourName[] = ["seatGreen", "navy", "sageDark", "red"];
const GUEST_SEATS: ColourName[] = ["chair", "mustard", "seatGreen", "pink", "teal"];

export type CafeParts = { blocks: Block[]; shades: Block[]; bulbs: Block[]; backdrop: Block[]; backdropBulbs: Block[]; tools: Block[] };

export function buildCafeParts({ withFloor }: { withFloor: boolean }): CafeParts {
  const p = new Pen();
  const shadePen = new Pen();
  const bulbPen = new Pen();
  const backZ = -FLOOR.depth / 2;

  floorAndEdges(p, withFloor);
  walls(p, shadePen, bulbPen);
  counter(p);
  counterExtras(p);
  matchaStation(p);
  rug(p);
  umbrellaStand(p);

  DESKS.forEach((d, i) => {
    const desk = p.at(d.desk[0], 0, d.desk[2]);
    laptopOf(desk, variant(LAPTOP_KINDS, i));
    cupOf(desk.at(0.3, 0, 0.02), variant(CUP_KINDS, i * 2 + 1));
    const seats = d.team === "analysis" ? ANALYSIS_SEATS : FIELD_SEATS;
    chairOf(p.at(...d.seat), variant(CHAIR_KINDS, i), variant(seats, i));
  });

  BISTRO_TABLES.forEach((t, i) => {
    const at = p.at(t.x, 0, t.z);
    roundTable(at);
    if (i % 3 === 0) {
      shakers(at.at(-0.15, 0, -0.1));
      tablePlant(at.at(0.2, 0, 0.12), variant(TABLE_PLANT_KINDS, i));
    } else if (i % 3 === 1) {
      cupOf(at.at(-0.15, 0, -0.08), variant(CUP_KINDS, i));
      cupOf(at.at(0.15, 0, 0.1), variant(CUP_KINDS, i + 2));
    } else {
      shakers(at.at(-0.15, 0, -0.1));
      cupOf(at.at(0.18, 0, 0.1), variant(CUP_KINDS, i));
    }
    const taken = DESKS.some((d) => d.desk[0] === t.x && d.desk[2] === t.z);
    if (!taken) chairOf(p.at(t.x, 0, t.z - 0.62), variant(CHAIR_KINDS, i + 1), variant(GUEST_SEATS, i));
    chairOf(p.at(t.x + t.side * 0.62, 0, t.z, t.side > 0 ? -Math.PI / 2 : Math.PI / 2), variant(CHAIR_KINDS, i + 2), variant(GUEST_SEATS, i + 1));
  });

  const { x0, x1, z, depth } = COMMUNAL;
  const third = (x1 - x0) / 3;
  for (let i = 0; i < 3; i++) p.slab(x0 + i * third + 0.01, x0 + (i + 1) * third - 0.01, 0.71, 0.77, z - depth / 2, z + depth / 2, "wood");
  for (let i = 0; i < 3; i++) {
    const cx = x0 + third * (i + 0.5);
    p.box([cx, 0.36, z], [0.08, 0.7, 0.08], "woodDark");
    p.box([cx, 0.02, z], [0.1, 0.04, 0.45], "woodDark");
    shakers(p.at(cx, 0, z - 0.1));
  }
  tablePlant(p.at(0, 0, z + 0.15), "flower");
  tablePlant(p.at(-1.8, 0, z + 0.25), "succulent");
  cupOf(p.at(1.3, 0, z + 0.2), "latte");
  COMMUNAL.frontChairsX.forEach((x, i) => chairOf(p.at(x, 0, z + 0.75, Math.PI), variant(["upholstered", "bentwood"] as const, i), variant(ANALYSIS_SEATS, i + 1)));
  for (const [x, cz] of COMMUNAL.endChairs) chairOf(p.at(x, 0, cz, -Math.PI / 2), "metal", "teal");

  BOOTHS.forEach((b, i) => {
    const bp = p.at(b.x, 0, backZ);
    booth(bp, b.width);
    for (const s of [-1, 1]) bp.box([s * (b.width / 2 - 0.32), 0.6, 0.3], [0.2, 0.12, 0.2], variant(["teal", "mustard", "red", "cream"] as const, i * 2 + (s + 1) / 2), 0, s * 0.2);
    const t = p.at(b.x, 0, BOOTH_TABLE_Z);
    squareTable(t, 1.1, 0.7);
    shakers(t.at(-0.35, 0, 0.12));
    cupOf(t.at(0.2, 0, -0.1), variant(CUP_KINDS, i + 3));
    if (i === 0) tablePlant(t.at(0.4, 0, 0.1), "herb");
  });

  const [tx, , tz] = DOOR_TABLE.table;
  squareTable(p.at(tx, 0, tz), 0.6, 0.6);
  shakers(p.at(tx, 0, tz));
  DOOR_TABLE.chairs.forEach((c, i) => chairOf(p.at(...c.at, c.turn), variant(["metal", "bentwood"] as const, i), variant(GUEST_SEATS, i + 2)));

  for (const pl of PLANTS) floorPlant(p.at(...pl.at), pl.kind, pl.big);
  for (const h of HANGING_PLANTS) hangingPlant(p.at(...h));
  LAMPS.forEach((l, i) => {
    const kind = variant(PENDANT_KINDS, i);
    pendantShade(shadePen.at(...l), kind);
    pendantBulb(bulbPen.at(...l), kind);
  });

  const back = buildBackdrop();
  return { blocks: p.list, shades: shadePen.list, bulbs: bulbPen.list, backdrop: back.blocks, backdropBulbs: back.bulbs, tools: buildToolBuildings() };
}

export function buildCoffeeShop({ withFloor }: { withFloor: boolean }): Block[] {
  const parts = buildCafeParts({ withFloor });
  return [...parts.blocks, ...parts.shades, ...parts.bulbs];
}
