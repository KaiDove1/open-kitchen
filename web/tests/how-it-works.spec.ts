import { test, expect } from "@playwright/test";

test("how-it-works tells the story and links to the demo and GitHub", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto("/how-it-works");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("AI agents do real work");
  for (const id of ["how-roster", "how-flow-section", "how-trust", "how-measured", "how-stack"]) {
    await expect(page.getByTestId(id)).toBeAttached();
  }
  await expect(page.getByRole("heading", { name: "Every robot is an agent." })).toBeVisible();
  await expect(page.getByTestId("how-flow")).toBeAttached();
  await expect(page.getByTestId("how-measured")).toContainText("22 of 22");
  await expect(page.getByTestId("how-measured")).toContainText("61 of 63");
  await expect(page.getByTestId("how-github")).toHaveAttribute("href", "https://github.com/KaiDove1/open-kitchen");
  const watch = page.getByTestId("how-watch");
  await expect(watch).toHaveAttribute("href", "/demo");
  await watch.click();
  await expect(page).toHaveURL(/\/demo/);
  expect(problems).toEqual([]);
});
