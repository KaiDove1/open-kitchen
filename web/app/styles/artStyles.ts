// Pixel retro and Blueprint, the two chosen styles (picked from ten; the /styles picker has been removed).
// Each style is plain data: a palette plus a few switches the scene reads.

export type Palette = {
  floor: string;
  wall: string;
  cap: string; // dark top edge of the cut-away walls, as in the reference image
  wood: string;
  seat: string;
  plant: string;
  pot: string;
  metal: string;
  skin: string;
  shirt: string;
  glow: string; // lamp bulb
  cup: string;
  floorAlt?: string; // second floor colour for a checked tile floor; falls back to `floor`
};

export type ArtStyle = {
  id: string;
  name: string;
  note: string;
  material: "standard" | "flat" | "toon" | "lambert" | "unlit";
  palette: Palette;
  background: string;
  segments: number; // roundness of cylinders and spheres: low = faceted
  shadows: boolean;
  light: number; // sun brightness
  ambient: number; // sky light brightness
  lightColor?: string;
  outlines?: string; // colour of a cartoon outline around each object
  edges?: string; // colour of drawn edge lines
  opacity?: number; // for see-through styles
  orthographic?: boolean; // no perspective, like an architect's drawing
  pixel?: boolean; // render at low resolution for a retro pixel look
  night?: boolean; // lamp lights the scene
};

// Look up one style by id (for pages that use a single style).
export function getArtStyle(id: string): ArtStyle {
  const style = ART_STYLES.find((s) => s.id === id);
  if (!style) throw new Error(`Unknown art style: ${id}`);
  return style;
}

// One colour everywhere except a few accents: for the blueprint style.
function mono(base: string, accents: Partial<Palette> = {}): Palette {
  return {
    floor: base, wall: base, cap: base, wood: base, seat: base, plant: base,
    pot: base, metal: base, skin: base, shirt: base, glow: base, cup: base,
    ...accents,
  };
}

export const ART_STYLES: ArtStyle[] = [
  {
    id: "pixel",
    name: "Pixel retro",
    note: "Rendered at low resolution: chunky pixels, like an old game.",
    material: "flat",
    palette: {
      floor: "#bcc1c6", wall: "#f2e3c6", cap: "#2d1e2f", wood: "#8f4e2f", seat: "#d1495b",
      plant: "#3e8948", pot: "#edd4b2", metal: "#2d1e2f", skin: "#f2b28c", shirt: "#00798c",
      glow: "#ffe066", cup: "#ffffff", floorAlt: "#b6bbc1",
    },
    background: "#2d1e2f", segments: 8, shadows: true, light: 2.0, ambient: 0.6, pixel: true,
  },
  {
    id: "blueprint",
    name: "Blueprint",
    note: "See-through shapes and white lines, like a technical drawing.",
    material: "unlit",
    palette: mono("#3d6fb6", { glow: "#ffffff" }),
    background: "#1d3f73", segments: 24, shadows: false, light: 0, ambient: 0, edges: "#e8f1ff", opacity: 0.25,
  },
];

// The blue "paper" colour behind the blueprint effect. One name, used by the cafe room and the cafe canvas.
export const BLUEPRINT_PAPER: string = getArtStyle("blueprint").background;
