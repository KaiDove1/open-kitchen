import type { CafeBuildingId } from "../../../lib/contracts/cafe.ts";
import { cafeBuildingAccent } from "../../../lib/theme.ts";

// The colours of the rooms. The shared pixel palette has only 13 names (no sage, brick, leather or grey floor),
// so the room keeps its own list. Same flat, chunky look; one place to change a colour.
export const COLOURS = {
  floor: "#bcc1c6", asphalt: "#4a4d54", floorAlt: "#b6bbc1", rim: "#5a4034", street: "#9aa0a6", kerb: "#b7bcc0",
  white: "#f1ede6", chair: "#d8d1cf", cream: "#f2e3c6",
  sage: "#96b38c", sageDark: "#7a9671",
  brick: "#98513f", mortar: "#82443a",
  wood: "#c48a58", woodDark: "#7a4a30",
  leather: "#b88b62", leatherDark: "#9d7350",
  seatGreen: "#4f6e48", leaf: "#3e8948", leaf2: "#58a35c", pot: "#ece7de", potGrey: "#8a8f94",
  steel: "#8d949b", steelLight: "#c3c8cd", dark: "#2d2a30", cap: "#2d1e2f",
  glass: "#b9dbe6", sky: "#cfe3ea", pane: "#cfe3ea", glow: "#ffe066", screen: "#6fcf8f",
  board: "#2a3330", chalk: "#e8e4d8", mat: "#4f6f55",
  terracotta: "#c4694a", leafDark: "#2f6b3a", leafLight: "#7bbf6a", cactus: "#5f9a5a", pink: "#e7829a", lilac: "#9a86c2", mustard: "#d9a82e", sageLight: "#b9d1ae",
  red: "#c8393b", orange: "#e9a24a", pastry: "#d9a066", choc: "#6a3b2a", paper: "#efe6d3",
  // kitchen and lab
  tileWhite: "#e9e6df", tileRed: "#b5483c", copper: "#b87333", teal: "#2fa7a0", amber: "#e8a23a", green: "#58b368", navy: "#35506b",
  neonSquare: cafeBuildingAccent.square, neonWeb: cafeBuildingAccent.web, neonWeather: cafeBuildingAccent.weather,
  neonCalendar: cafeBuildingAccent.calendar, neonPhone: cafeBuildingAccent.phone,
  matcha: "#8db04b", matchaBright: "#a6e04c", matchaDeep: "#4f7a32", bamboo: "#f0dc8e", bambooDark: "#a98a4a", ledOff: "#3d4348",
  bark: "#6b4a34", lampGlass: "#fff1b8",
  labWhite: "#f6f8f9", labGrey: "#dfe5e8", labLine: "#b6e3e0", signal: "#b9c94a",
} as const;

export type ColourName = keyof typeof COLOURS;

export const NEON = {
  square: "neonSquare", web: "neonWeb", weather: "neonWeather", calendar: "neonCalendar", phone: "neonPhone",
} as const satisfies Record<CafeBuildingId, ColourName>;
