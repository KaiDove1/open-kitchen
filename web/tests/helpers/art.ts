import type { BrowserContext, test as base } from "@playwright/test";
import { CAFE_ART } from "../../lib/contracts/cafeLook";

export async function forcePixelArt(context: BrowserContext) {
  await context.addInitScript(
    ([key]) => {
      if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, "pixel");
    },
    [CAFE_ART.storageKey],
  );
}

export function pixelArtByDefault(test: typeof base) {
  test.beforeEach(async ({ context }) => {
    await forcePixelArt(context);
  });
}
