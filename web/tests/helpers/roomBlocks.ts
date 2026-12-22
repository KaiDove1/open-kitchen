import { register } from "node:module";

register("./aliasHooks.mjs", import.meta.url);

export async function loadRoomBlocks() {
  const tools = await import("../../app/cafe/room/toolBuildings.ts");
  const backdrop = await import("../../app/cafe/room/backdrop.ts");
  return { tools: tools.buildToolBuildings(), backdrop: backdrop.buildBackdrop().blocks };
}
